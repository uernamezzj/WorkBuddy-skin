import os
import sys
import struct
import shutil
import ctypes
from ctypes import wintypes
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8', errors='replace')

PROJECT_DIR = r'D:\Projects\AI\WorkBuddy-skin'
ICON_PNG = os.path.join(PROJECT_DIR, 'icon.png')
ICON_ICO = os.path.join(PROJECT_DIR, 'launcher_icon.ico')

WB_DIR = r'D:\Users\31305\AppData\Local\Programs\WorkBuddy'
ASSETS_DIR = os.path.join(WB_DIR, 'Assets')
RES_UNPACKED = os.path.join(WB_DIR, 'resources', 'app.asar.unpacked', 'resources')
RES_DIR = os.path.join(WB_DIR, 'resources')
EXE_PATH = os.path.join(WB_DIR, 'WorkBuddy.exe')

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
        buf = ctypes.create_string_buffer(img_bytes)
        UpdateResourceW(
            hUpdate,
            ctypes.cast(RT_ICON, ctypes.c_void_p),
            ctypes.cast(icon_id, ctypes.c_void_p),
            1033,
            buf,
            len(img_bytes)
        )

    for grp_id in [1, 101]:
        grp_buf = ctypes.create_string_buffer(grp_data)
        UpdateResourceW(
            hUpdate,
            ctypes.cast(RT_GROUP_ICON, ctypes.c_void_p),
            ctypes.cast(grp_id, ctypes.c_void_p),
            1033,
            grp_buf,
            len(grp_data)
        )

    res = EndUpdateResourceW(hUpdate, False)
    if res:
        print(f"✅ Successfully updated PE icon in {target_exe}")
        return True
    else:
        err = ctypes.GetLastError()
        print(f"EndUpdateResourceW error {err}")
        return False

def main():
    print(f"🎨 Generating icon assets from: {ICON_PNG}")
    src_img = Image.open(ICON_PNG).convert('RGBA')

    # 1. Update Assets directory (Windows tiles & Taskbar)
    if os.path.exists(ASSETS_DIR):
        print(f"Updating Assets in {ASSETS_DIR}...")
        for fname in os.listdir(ASSETS_DIR):
            if fname.endswith('.png'):
                fpath = os.path.join(ASSETS_DIR, fname)
                try:
                    with Image.open(fpath) as cur:
                        w, h = cur.size
                    resized = src_img.resize((w, h), Image.Resampling.LANCZOS)
                    resized.save(fpath, format='PNG', optimize=True)
                except Exception as e:
                    print(f"  Error updating {fname}: {e}")
        print("✅ Assets directory updated.")

    # 2. Update resources/app.asar.unpacked/resources/
    if os.path.exists(RES_UNPACKED):
        print(f"Updating unpacked resources in {RES_UNPACKED}...")
        # icon.ico
        shutil.copyfile(ICON_ICO, os.path.join(RES_UNPACKED, 'icon.ico'))
        shutil.copyfile(ICON_ICO, os.path.join(RES_UNPACKED, 'icon-office.ico'))
        # icon.png (256x256)
        src_img.resize((256, 256), Image.Resampling.LANCZOS).save(os.path.join(RES_UNPACKED, 'icon.png'), format='PNG')
        print("✅ Unpacked resources updated.")

    # 3. Update resources/
    if os.path.exists(RES_DIR):
        print(f"Updating resources in {RES_DIR}...")
        shutil.copyfile(ICON_ICO, os.path.join(RES_DIR, 'icon.ico'))
        src_img.resize((256, 256), Image.Resampling.LANCZOS).save(os.path.join(RES_DIR, 'icon.png'), format='PNG')
        print("✅ Resources updated.")

    # 4. Update PE Resource Icon of WorkBuddy.exe
    if os.path.exists(EXE_PATH):
        print(f"Updating PE Resource Icon for {EXE_PATH}...")
        update_pe_icon(EXE_PATH, ICON_ICO)

    # 5. Notify Shell & Taskbar to refresh icon cache
    try:
        ctypes.windll.shell32.SHChangeNotify(0x08000000, 0x0000, None, None) # SHCNE_ASSOCCHANGED
        print("✅ Windows Shell icon cache refresh notification sent.")
    except Exception as e:
        print(f"Shell notification failed: {e}")

if __name__ == '__main__':
    main()
