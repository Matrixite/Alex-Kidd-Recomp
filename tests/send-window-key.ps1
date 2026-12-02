param([int]$ProcessId, [int]$Key)
$ErrorActionPreference='Stop'
# Target only the hidden test process; do not steal focus or send global keys.
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class TestWindowKey {
    public delegate bool Callback(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback cb, IntPtr data);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
    [DllImport("user32.dll")] static extern uint MapVirtualKey(uint code, uint type);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint message, IntPtr key, IntPtr bits);
    public static void Send(int process, int key) {
        bool found = false;
        EnumWindows((window, data) => {
            uint owner; GetWindowThreadProcessId(window, out owner);
            if (owner != process) return true;
            uint scan = MapVirtualKey((uint)key, 0);
            uint bits = 1 | (scan << 16);
            if (key >= 0x25 && key <= 0x28) bits |= 0x01000000;
            PostMessage(window, 0x100, (IntPtr)key, (IntPtr)bits);
            PostMessage(window, 0x101, (IntPtr)key, (IntPtr)(long)(bits | 0xC0000000));
            found = true; return true;
        }, IntPtr.Zero);
        if (!found) throw new Exception("Test process has no window");
    }
}
'@
[TestWindowKey]::Send($ProcessId,$Key)
