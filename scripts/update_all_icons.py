import os
import sys
import struct
import shutil
import ctypes
import re
from ctypes import wintypes
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8', errors='replace')

PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON_PNG = os.path.join(PROJECT_DIR, 'icon.png')
ICON_ICO = os.path.join(PROJECT_DIR, 'launcher_icon.ico')
CFG_FILE = os.path.join(PROJECT_DIR, 'workbuddy_location.cfg')

def find_wb_exe():
    if len(sys.argv) > 1 and sys.argv[1]:
        p = sys.argv[1].strip('\"\'')
        if os.path.isdir(p):
            p = os.path.join(p, 'WorkBuddy.exe')
        if os.path.exists(p):
            return p

    if os.path.exists(CFG_FILE):
        try:
            with open(CFG_FILE, 'r', encoding='utf-8') as f:
                saved = f.read().strip()
                if saved and os.path.exists(saved):
                    return saved
        except Exception:
            pass

    # 注册表查找
    try:
        import winreg
        reg_keys = [
            (winreg.HKEY_CURRENT_USER, r"Software\Classes\workbuddy\shell\open\command"),
            (winreg.HKEY_CURRENT_USER, r"Software\Classes\Applications\WorkBuddy.exe\shell\open\command"),
            (winreg.HKEY_LOCAL_MACHINE, r"Software\Classes\workbuddy\shell\open\command"),
            (winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\App Paths\WorkBuddy.exe"),
            (winreg.HKEY_LOCAL_MACHINE, r"Software\Microsoft\Windows\CurrentVersion\App Paths\WorkBuddy.exe")
        ]
        for root, sub in reg_keys:
            try:
                k = winreg.OpenKey(root, sub)
                val, _ = winreg.QueryValueEx(k, "")
                if val:
                    m = re.search(r'"([^"]+WorkBuddy\.exe)"', val, re.I) or re.search(r'([^\s"]+WorkBuddy\.exe)', val, re.I)
                    if m and os.path.exists(m.group(1)):
                        return m.group(1)
            except Exception:
                pass
    except Exception:
        pass

    # 常见路径探测
    user = os.environ.get('USERNAME', '')
    local_app = os.environ.get('LOCALAPPDATA', '')
    prog_files = os.environ.get('ProgramFiles', '')
    prog_files_x86 = os.environ.get('ProgramFiles(x86)', '')

    candidates = [
        os.path.join(local_app, 'Programs', 'WorkBuddy', 'WorkBuddy.exe'),
        os.path.join(prog_files, 'WorkBuddy', 'WorkBuddy.exe'),
        os.path.join(prog_files_x86, 'WorkBuddy', 'WorkBuddy.exe'),
        rf"D:\Users\{user}\AppData\Local\Programs\WorkBuddy\WorkBuddy.exe",
        rf"C:\Users\{user}\AppData\Local\Programs\WorkBuddy\WorkBuddy.exe"
    ]
    for c in candidates:
        if os.path.exists(c):
            return c

    for d in ['C', 'D', 'E', 'F', 'G']:
        tries = [
            rf"{d}:\Users\{user}\AppData\Local\Programs\WorkBuddy\WorkBuddy.exe",
            rf"{d}:\Programs\WorkBuddy\WorkBuddy.exe",
            rf"{d}:\WorkBuddy\WorkBuddy.exe",
        ]
        for t in tries:
            if os.path.exists(t):
                return t

    return None

target_exe = find_wb_exe()
if not target_exe:
    print("❌ Could not locate WorkBuddy.exe automatically.")
    sys.exit(1)

# 保存到配置
try:
    with open(CFG_FILE, 'w', encoding='utf-8') as f:
        f.write(target_exe)
except Exception:
    pass

WB_DIR = os.path.dirname(target_exe)
ASSETS_DIR = os.path.join(WB_DIR, 'Assets')
RES_UNPACKED = os.path.join(WB_DIR, 'resources', 'app.asar.unpacked', 'resources')
RES_DIR = os.path.join(WB_DIR, 'resources')
EXE_PATH = target_exe

print(f"Target WorkBuddy located at: {EXE_PATH}")

kernel32 = ctypes.windll.kernel32
BeginUpdateResourceW = kernel32.BeginUpdateResourceW
BeginUpdateResourceW.argtypes = [wintypes.LPCWSTR, wintypes.BOOL]
BeginUpdateResourceW.restype = wintypes.HANDLE

UpdateResourceW = kernel32.UpdateResourceW
UpdateResourceW.argtypes = [
    wintypes.HANDLE,
    ctypes.c_void_p,
    ctypes.c_void_p,
    wintypes.WORD,
    ctypes.c_void_p,
    wintypes.DWORD
]
UpdateResourceW.restype = wintypes.BOOL

EndUpdateResourceW = kernel32.EndUpdateResourceW
EndUpdateResourceW.argtypes = [wintypes.HANDLE, wintypes.BOOL]
EndUpdateResourceW.restype = wintypes.BOOL

RT_ICON = 3
RT_GROUP_ICON = 14

def update_pe_icon(target_exe, ico_file):
    if not os.path.exists(target_exe) or not os.path.exists(ico_file):
        print(f"Skipping PE icon update: {target_exe} or {ico_file} not found")
        return False

    with open(ico_file, 'rb') as f:
        ico_data = f.read()

    idReserved, idType, idCount = struct.unpack_from('<HHH', ico_data, 0)
    if idType != 1:
        print("Not a valid ICO")
        return False

    grp_entries = []
    icon_images = []
    offset = 6
    for i in range(idCount):
        bWidth, bHeight, bColorCount, bReserved, wPlanes, wBitCount, dwBytesInRes, dwImageOffset = struct.unpack_from(
            '<BBBBHHII', ico_data, offset
        )
        offset += 16
        icon_id = i + 1
        grp_entry = struct.pack(
            '<BBBBHHIH',
            bWidth, bHeight, bColorCount, bReserved, wPlanes, wBitCount, dwBytesInRes, icon_id
        )
        grp_entries.append(grp_entry)
        img_bytes = ico_data[dwImageOffset : dwImageOffset + dwBytesInRes]
        icon_images.append((icon_id, img_bytes))

    grp_data = struct.pack('<HHH', idReserved, idType, idCount) + b''.join(grp_entries)

    hUpdate = BeginUpdateResourceW(target_exe, False)
    if not hUpdate:
        err = ctypes.GetLastError()
        print(f"BeginUpdateResourceW error {err}")
        return False

    for icon_id, img_bytes in icon_images:
        res = UpdateResourceW(
            hUpdate,
            ctypes.c_void_p(RT_ICON),
            ctypes.c_void_p(icon_id),
            0,
            img_bytes,
            len(img_bytes)
        )
        if not res:
            print(f"Failed to update RT_ICON id {icon_id}")

    res_grp = UpdateResourceW(
        hUpdate,
        ctypes.c_void_p(RT_GROUP_ICON),
        ctypes.c_void_p(1),
        0,
        grp_data,
        len(grp_data)
    )
    if not res_grp:
        print("Failed to update RT_GROUP_ICON")

    success = EndUpdateResourceW(hUpdate, False)
    if not success:
        err = ctypes.GetLastError()
        print(f"EndUpdateResourceW error {err}")
        return False

    return True

def generate_assets_from_png(src_png):
    if not os.path.exists(src_png):
        print(f"Source PNG not found: {src_png}")
        return

    print(f"🎨 Generating icon assets from: {src_png}")
    im = Image.open(src_png)

    # 1. Update Assets/ directory
    if os.path.exists(ASSETS_DIR):
        print(f"Updating Assets in {ASSETS_DIR}...")
        for name in os.listdir(ASSETS_DIR):
            fpath = os.path.join(ASSETS_DIR, name)
            if name.lower().endswith('.png'):
                try:
                    with Image.open(fpath) as target_im:
                        w, h = target_im.size
                    resized = im.resize((w, h), Image.Resampling.LANCZOS)
                    resized.save(fpath)
                except Exception as e:
                    pass
        print("✅ Assets directory updated.")

    # 2. Update resources/app.asar.unpacked/resources/
    if os.path.exists(RES_UNPACKED):
        print(f"Updating unpacked resources in {RES_UNPACKED}...")
        for name in os.listdir(RES_UNPACKED):
            fpath = os.path.join(RES_UNPACKED, name)
            if name.lower().endswith('.png'):
                try:
                    with Image.open(fpath) as target_im:
                        w, h = target_im.size
                    resized = im.resize((w, h), Image.Resampling.LANCZOS)
                    resized.save(fpath)
                except Exception as e:
                    pass
        print("✅ Unpacked resources updated.")

    # 3. Update resources/
    if os.path.exists(RES_DIR):
        print(f"Updating resources in {RES_DIR}...")
        for name in os.listdir(RES_DIR):
            fpath = os.path.join(RES_DIR, name)
            if name.lower().endswith('.png'):
                try:
                    with Image.open(fpath) as target_im:
                        w, h = target_im.size
                    resized = im.resize((w, h), Image.Resampling.LANCZOS)
                    resized.save(fpath)
                except Exception as e:
                    pass
        print("✅ Resources updated.")

    # 4. Update PE Resource Icon
    if os.path.exists(EXE_PATH) and os.path.exists(ICON_ICO):
        print(f"Updating PE Resource Icon for {EXE_PATH}...")
        if update_pe_icon(EXE_PATH, ICON_ICO):
            print(f"✅ Successfully updated PE icon in {EXE_PATH}")

    # 5. Refresh Shell Cache
    try:
        SHCNE_ASSOCCHANGED = 0x08000000
        SHCNF_IDLIST = 0x0000
        ctypes.windll.shell32.SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, None, None)
        print("✅ Windows Shell icon cache refresh notification sent.")
    except Exception as e:
        print(f"Warning: Failed to refresh shell cache: {e}")

if __name__ == '__main__':
    generate_assets_from_png(ICON_PNG)
