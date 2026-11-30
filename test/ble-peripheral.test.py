import asyncio
import base64
import contextlib
import io
import json
import os
from pathlib import Path
import runpy
import sys
import unittest
from unittest.mock import patch
from dbus_next import DBusError, Variant

module = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'native/ble-peripheral'))
Characteristic = module['Characteristic']
UUID = 'b51d91a4-e482-6970-58b0-6e925f6606be'


class BluezInterfaceTests(unittest.TestCase):
    def test_native_characteristics_and_subscription(self):
        rx, tx = Characteristic(False), Characteristic(True)
        self.assertEqual(rx.UUID, '8b7e0002-5641-554c-5459-532d424c4500')
        self.assertEqual(tx.UUID, '8b7e0003-5641-554c-5459-532d424c4500')
        self.assertEqual(tx.Flags, ['notify'])
        with contextlib.redirect_stdout(io.StringIO()) as output:
            tx.StartNotify()
            tx.send(b'\x01hello')
            rx.WriteValue(b'\x01reply', {'device': Variant('o', '/org/bluez/hci0/dev_A')})
            tx.StopNotify()
        events = [json.loads(line) for line in output.getvalue().splitlines()]
        self.assertEqual([e['state'] for e in events], ['connected', 'data', 'disconnected'])
        self.assertEqual(base64.b64decode(events[1]['packet']), b'\x01reply')
        self.assertEqual(tx.Value, b'\x01hello')
        with self.assertRaises(ValueError):
            tx.send(b'\x01hello')

    def test_rejects_other_devices_offsets_and_invalid_writes(self):
        rx = Characteristic(False)
        a, b = Variant('o', '/org/bluez/hci0/dev_A'), Variant('o', '/org/bluez/hci0/dev_B')
        with contextlib.redirect_stdout(io.StringIO()):
            rx.WriteValue(b'\x00data', {'device': a})
        for value, options in [(b'\x01next', {'device': b}), (b'x', {}),
                               (b'x', {'device': a, 'offset': Variant('q', 1)}),
                               (b'x' * 513, {'device': a}), (b'', {'device': a})]:
            with self.assertRaises(DBusError):
                rx.WriteValue(value, options)

    def test_advertisement_carries_only_the_session_uuid(self):
        advertisement = module['Advertisement'](UUID)
        self.assertEqual(advertisement.Type, 'peripheral')
        self.assertEqual(advertisement.ServiceUUIDs, [UUID])
        self.assertEqual(module['Service'](UUID).Primary, True)


class Bus:
    def __init__(self, fail_advertising=False, powered=True):
        self.exports = {}
        self.events = []
        self.fail_advertising = fail_advertising
        self.powered = powered

    async def connect(self): return self
    async def introspect(self, *_): return None
    def get_proxy_object(self, *_): return self
    def get_interface(self, *_): return self
    async def call_get_managed_objects(self):
        return {'/org/bluez/hci0': {'org.bluez.GattManager1': {}, 'org.bluez.LEAdvertisingManager1': {},
                                   'org.bluez.Adapter1': {'Powered': Variant('b', self.powered)}}}
    def export(self, path, interface): self.exports[path] = interface
    async def call_register_application(self, path, options):
        self.events.append(('register-app', path))
        self.assert_exported()
    def assert_exported(self):
        assert self.exports[module['SERVICE']].UUID == UUID
        assert self.exports[module['RX']].UUID == module['RX_UUID']
        assert self.exports[module['TX']].UUID == module['TX_UUID']
    async def call_register_advertisement(self, path, options):
        if self.fail_advertising: raise RuntimeError('No advertising slot')
        self.events.append(('register-ad', path))
        self.exports[module['TX']].StartNotify()
    async def call_unregister_application(self, path): self.events.append(('unregister-app', path))
    async def call_unregister_advertisement(self, path): self.events.append(('unregister-ad', path))
    def disconnect(self): self.events.append(('disconnect',))


class BluezLifecycleTests(unittest.IsolatedAsyncioTestCase):
    async def run_pipe(self, bus):
        read_fd, write_fd = os.pipe()
        commands = [{'service': UUID}, {'id': 1, 'packet': base64.b64encode(b'\x01test').decode()}]
        os.write(write_fd, ''.join(json.dumps(c) + '\n' for c in commands).encode())
        os.close(write_fd)
        run_globals = module['run'].__globals__
        with os.fdopen(read_fd) as source, patch.object(sys, 'stdin', source), \
             patch.dict(run_globals, MessageBus=lambda **_: bus), \
             contextlib.redirect_stdout(io.StringIO()) as output:
            await module['run']()
        return [json.loads(line) for line in output.getvalue().splitlines()]

    async def test_registers_sends_and_unregisters_on_pipe_close(self):
        bus = Bus()
        events = await self.run_pipe(bus)
        self.assertIn({'state': 'ready'}, events)
        self.assertIn({'state': 'sent', 'id': 1}, events)
        self.assertEqual([e[0] for e in bus.events],
                         ['register-app', 'register-ad', 'unregister-ad', 'unregister-app', 'disconnect'])

    async def test_failed_advertisement_unregisters_the_application(self):
        bus = Bus(fail_advertising=True)
        with self.assertRaisesRegex(RuntimeError, 'advertising'):
            await self.run_pipe(bus)
        self.assertEqual([e[0] for e in bus.events], ['register-app', 'unregister-app', 'disconnect'])

    async def test_disabled_adapter_is_not_powered_on_by_the_helper(self):
        bus = Bus(powered=False)
        with self.assertRaisesRegex(ValueError, 'powered'):
            await self.run_pipe(bus)
        self.assertEqual(bus.events, [('disconnect',)])


if __name__ == '__main__':
    unittest.main()
