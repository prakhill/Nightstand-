"""Drives the installed app on an emulator: open a PDF through Android's picker, look a word up, underline it, check it is saved in the file."""
import subprocess as sp, re, time, os, sys, xml.etree.ElementTree as X
os.makedirs('shots', exist_ok=True); n = 0
def adb(*a, b=False): r = sp.run(['adb', *a], capture_output=True, timeout=90); return r.stdout if b else r.stdout.decode(errors='replace') + r.stderr.decode(errors='replace')
def sh(c): return adb('shell', c)
def shot(name):
    global n; n += 1; open(f'shots/{n:02d}-{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', b=True))
def nodes():
    sh('uiautomator dump /sdcard/u.xml'); t = sh('cat /sdcard/u.xml'); i = t.find('<?xml')
    try: return [(e.get('text') or e.get('content-desc') or '', list(map(int, re.findall(r'\d+', e.get('bounds'))))) for e in X.fromstring(t[i:t.rfind('>') + 1].encode()).iter('node')]
    except Exception as e: print('dump failed', e, t[:200]); return []
def tap(text, tries=8, exact=False):
    for _ in range(tries):
        for t, b in nodes():
            if (t == text if exact else text.lower() in t.lower()) and b[2] > b[0]: sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); print('tap', t); time.sleep(2); return True
        time.sleep(2)
    print('NOT FOUND', text, [t for t, _ in nodes() if t][:40]); shot('missing'); return False
ok = True
print(adb('install', '-r', 'out/Nightstand.apk')); adb('push', 'test/one.pdf', '/sdcard/Download/one.pdf'); sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/one.pdf')
adb('logcat', '-c'); sh('am start -W -n in.prateek.nightstand/.MainActivity'); time.sleep(12); shot('library')
ok &= tap('Open PDF', exact=True); shot('sheet'); ok &= tap('Choose from Drive'); time.sleep(3); shot('picker')
if not tap('one.pdf', 3): tap('Show roots', 2); tap('Downloads', 2); ok &= tap('one.pdf', 3)
time.sleep(12); shot('book')
word = next(((t, b) for t, b in nodes() if 'Working capital' in t), None); print('text', word and word[1])
size = [int(x) for x in re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1]]
x, y = size[0] // 2, size[1] // 2
sh(f'input swipe {x} {y} {x} {y} 1000'); time.sleep(3); shot('meaning'); ok &= tap('Underline'); shot('underlined')
sh('input keyevent 4'); time.sleep(10); shot('saved')
adb('pull', '/sdcard/Download/one.pdf', 'shots/after.pdf'); d = open('shots/after.pdf', 'rb').read(); good = b'NightstandMarks' in d and b'/Underline' in d
print('SAVED IN ORIGINAL:', good, len(d)); ok &= good
log = adb('logcat', '-d'); open('shots/log.txt', 'w').write('\n'.join(l for l in log.splitlines() if re.search(r'chromium|AndroidRuntime|nightstand', l))[-60000:])
print('RESULT', 'PASS' if ok else 'FAIL'); sys.exit(0 if ok else 1)
