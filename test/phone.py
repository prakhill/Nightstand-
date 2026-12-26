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
def tap(text, tries=5, exact=False):
    for _ in range(tries):
        for t, b in nodes():
            if (t == text if exact else text.lower() in t.lower()) and b[2] > b[0]: sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); print('tap', t[:60]); time.sleep(2); return True
        time.sleep(2)
    print('NOT FOUND', text, [t[:40] for t, _ in nodes() if t][:25]); shot('missing'); return False
fails = []
def check(name, good): print('CHECK', name, 'ok' if good else 'FAILED'); (None if good else fails.append(name)); return good
def pdf(): adb('pull', '/sdcard/Download/one.pdf', 'shots/after.pdf'); return open('shots/after.pdf', 'rb').read()
def texts(want=None):
    for _ in range(6):
        t = ' '.join(t for t, _ in nodes())
        if not want or want in t: break
        time.sleep(3)
    return t
A = 'in.prateek.nightstand/.MainActivity'
print(adb('install', '-r', 'out/Nightstand.apk')); adb('push', 'test/one.pdf', '/sdcard/Download/one.pdf'); sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/one.pdf')
size = [int(x) for x in re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1]]; x, y = size[0] * 3 // 10, size[1] // 2 # inside the left one of the two pages a tablet shows
adb('logcat', '-c'); sh('am start -W -n ' + A); time.sleep(10); shot('library')
tap('Open', exact=True); tap('This phone or another app'); time.sleep(3); shot('picker')
check('pdf listed in Downloads', tap('one.pdf', 5, exact=True)); time.sleep(8); shot('book'); check('book text shown', 'Working capital' in texts())
sh('cmd connectivity airplane-mode enable'); time.sleep(3) # the dictionary must work with no internet at all
sh(f'input swipe {x} {y} {x} {y} 1000'); time.sleep(3); shot('meaning'); t = texts(); check('meaning shown with no internet', re.search(r'\b(noun|verb|adjective|adverb)\b', t)); check('no Android copy bar over it', 'Read aloud' not in t and 'Select all' not in t)
sh('cmd connectivity airplane-mode disable'); check('underline button', tap('Underline')); shot('underlined'); sh('input keyevent 4'); time.sleep(8); shot('saved')
d = pdf(); check('underline saved inside the PDF', b'NightstandMarks' in d and b'/Underline' in d)
# killed by Android while reading: comes back to the book, mark still there
tap('Continue reading'); time.sleep(5); sh('am force-stop in.prateek.nightstand'); sh('am start -W -n ' + A); time.sleep(9); shot('after-kill'); check('returns to the book after being killed', 'Working capital' in texts('Working capital'))
# home button straight after marking: saved without closing the book
sh(f'input swipe {x} {y+260} {x} {y+260} 1000'); time.sleep(3); tap('Highlight Yellow'); sh('input keyevent 3'); time.sleep(8); d = pdf(); check('saved when leaving the app', d.count(b'/Highlight') >= 1 and b'/Underline' in d)
sh('am start -n ' + A); time.sleep(3); sh(f'input tap {x} {y}'); time.sleep(2); shot('tap-mark'); check('tapping a mark opens it', tap('Done', 3, exact=True)); time.sleep(1); sh(f'input tap {x} {y+400}'); time.sleep(2); shot('menu'); check('menu opens', tap('Original page')); time.sleep(5); shot('original'); sh(f'input stylus swipe {size[0]//2} {y} {size[0]//2+200} {y+60} 600'); time.sleep(2); shot('s-pen'); print('S Pen bar', 'Eraser' in texts()); tap('Stop drawing', 1); sh('input swipe 900 1000 200 1000 150'); time.sleep(4); shot('original-page-2'); tap('Page', 1)
sh('settings put system accelerometer_rotation 0'); sh('settings put system user_rotation 1'); time.sleep(4); shot('landscape'); sh('settings put system user_rotation 0'); time.sleep(3); shot('back-to-portrait')
sh('input keyevent 4'); time.sleep(3); tap('Display settings'); tap('Night', exact=True); time.sleep(1); shot('night'); sh('input keyevent 4'); time.sleep(1)
sh('cmd connectivity airplane-mode enable'); time.sleep(2); tap('Continue reading'); time.sleep(4); shot('no-internet'); check('opens with no internet', 'could not' not in texts().lower()); sh('cmd connectivity airplane-mode disable')
# an article shared from the browser, a whole folder with a folder and a zip in it, and the reading page
time.sleep(4); sh(f"am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Working capital https://en.wikipedia.org/wiki/Working_capital' -n {A}"); time.sleep(12); t = texts('current assets'); shot('article'); check('a shared article opens in the reader', 'current assets' in t); sh('input keyevent 4'); time.sleep(3)
import zipfile; raw = open('test/one.pdf', 'rb').read(); os.makedirs('up/Books/Finance', exist_ok=True); open('up/Books/Finance/Two.pdf', 'wb').write(raw + b'\n%2\n'); z = zipfile.ZipFile('up/Books/More.zip', 'w', zipfile.ZIP_DEFLATED); z.writestr('Three.pdf', raw + b'\n%3\n'); z.writestr('in/Lamp.epub', open('test/book.epub', 'rb').read()); z.close(); adb('push', 'up/Books', '/sdcard/Download/')
tap('Open', exact=True); tap('A whole folder'); time.sleep(3); shot('folder-picker'); tap('Books', exact=True); tap('Use this folder'); tap('Allow', exact=True); time.sleep(4); shot('folder-found'); tap('Import all'); t = texts('Import finished'); shot('imported'); check('a whole folder is imported, zip and all', '3 books added' in t); tap('Done', exact=True); shot('shelves')
tap('Your reading'); t = texts('% read'); shot('reading'); check('the reading page shows what is left', re.search(r'\d+% read, \d+% left', t)); sh('input keyevent 4'); time.sleep(1)
log = adb('logcat', '-d'); open('shots/log.txt', 'w').write('\n'.join(l for l in log.splitlines() if re.search(r'chromium|AndroidRuntime|[Nn]ightstand', l))[-60000:])
check('no crash', 'FATAL EXCEPTION' not in log or 'in.prateek' not in log[log.find('FATAL EXCEPTION'):][:600])
# shared from another app (read-only), then the reader is asked to keep a copy
sh('input keyevent 4'); time.sleep(2); tap('Open', exact=True); tap('Connect Google Drive'); check('Drive button leads somewhere', 'Google' in texts()); shot('drive'); sh('input keyevent 4')
print('RESULT', 'PASS' if not fails else 'FAIL ' + ', '.join(fails)); sys.exit(1 if fails else 0)
