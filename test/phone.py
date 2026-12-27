"""Drives the installed app on an emulator: full screen (status & nav bars hidden, incl. after picker & keyboard), open a PDF, look a word up, underline, rename in a chosen folder, and verify persistence."""
import subprocess as sp, re, time, os, sys, zipfile, xml.etree.ElementTree as X
os.makedirs('shots', exist_ok=True); n = 0
def adb(*a, b=False):
    try: r = sp.run(['adb', *a], capture_output=True, timeout=150)
    except sp.TimeoutExpired: print('NO ANSWER in 150 s:', *a[:4]); return b'' if b else '' # the checks after it tell whether that mattered
    return r.stdout if b else r.stdout.decode(errors='replace') + r.stderr.decode(errors='replace')
def sh(c):
    r = adb('shell', c)
    if 'no devices/emulators found' in r: print('CHECK the virtual device is still alive FAILED'); print('RESULT FAIL the virtual device died'); os.system('tail -40 emu.log'); sys.exit(1)
    return r
def shot(name):
    global n; n += 1; open(f'shots/{n:02d}-{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', b=True))
def nodes():
    sh('uiautomator dump /sdcard/u.xml'); t = sh('cat /sdcard/u.xml'); i = t.find('<?xml')
    try: return [(e.get('text') or e.get('content-desc') or '', list(map(int, re.findall(r'\d+', e.get('bounds'))))) for e in X.fromstring(t[i:t.rfind('>') + 1].encode()).iter('node')]
    except Exception as e: print('dump failed', e, t[:200]); return []
def find(text, exact, seen): return next((b for t, b in seen if (t.lower() == text.lower() if exact else text.lower() in t.lower()) and b[2] > b[0]), None)
def tap(text, tries=5, exact=False):
    for _ in range(tries):
        seen = nodes(); b = find(text, exact, seen)
        for _ in range(4): # a sheet may still be sliding up: wait until the button stands still
            if not b: break
            was = b; time.sleep(.4); seen = nodes(); b = find(text, exact, seen)
            if b == was: break
        if b and text.startswith('Options for') and (b[1] + b[3]) // 2 > H * 3 // 4: # the round Open button floats over the lower part of the shelf: scroll the book up from under it
            sh(f'input swipe {W // 2} {H * 7 // 10} {W // 2} {H * 4 // 10} 600'); time.sleep(1.5); b = find(text, exact, nodes()) or b
        if b: sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); print('tap', text); time.sleep(2); return True
        if any(t.lower() == text.lower() if exact else text.lower() in t.lower() for t, _ in seen): sh(f'input swipe {W // 2} {H * 7 // 10} {W // 2} {H * 4 // 10} 600') # it is further down: scroll like a finger does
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
def bars_hidden():
    # what the screen itself reports: both bars must be listed, and neither visible
    d = sh('dumpsys window'); ok = True
    for kind in ('statusBars', 'navigationBars'):
        l = [m.group(0).strip() for m in re.finditer(r'InsetsSource [^\n]*' + kind + r'[^\n]*[vV]isible=(true|false)[^\n]*', d)]
        if not l or any(re.search(r'[vV]isible=true', x) for x in l): ok = False; print('BAR', kind, l[:4] or 'not found in the report')
    return ok

A = 'in.prateek.nightstand/.MainActivity'
print(adb('install', '-r', 'out/Nightstand.apk')); adb('push', 'test/one.pdf', '/sdcard/Download/one.pdf'); sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/one.pdf')
W, H = [int(x) for x in re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1]]
x, y = W * 3 // 10, H // 2 + (32 if W < 900 else 0) # on a word, not between two paragraphs; inside the left page on tablet or main column on phone
adb('logcat', '-c'); sh('am start -W -n ' + A); time.sleep(10); shot('library')
tap('Got it', 6) # Android says once how to leave full screen
check('full screen on start (status and nav bars hidden)', bars_hidden())

tap('Open', exact=True); tap('This device or another app'); time.sleep(3); shot('picker')
check('pdf listed in Downloads', tap('one.pdf', 5, exact=True)); time.sleep(8); shot('book'); check('book text shown', 'Working capital' in texts())
check('full screen after file picker', bars_hidden())

sh('cmd connectivity airplane-mode enable'); time.sleep(3) # the dictionary must work with no internet at all
sh(f'input swipe {x} {y} {x} {y} 1000'); time.sleep(3); shot('meaning'); t = texts(); check('meaning shown with no internet', bool(re.search(r'\b(noun|verb|adjective|adverb)\b', t))); check('no Android copy bar over it', 'Read aloud' not in t and 'Select all' not in t)
sh('cmd connectivity airplane-mode disable'); check('underline button', tap('Underline')); shot('underlined'); sh('input keyevent 4'); time.sleep(8); shot('saved')
d = pdf(); check('underline saved inside the PDF', b'NightstandMarks' in d and b'/Underline' in d)

# keyboard open & close in library search: bars must stay hidden after keyboard closes
sh('uiautomator dump /sdcard/u.xml'); m = re.search(r'class="android.widget.EditText"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', sh('cat /sdcard/u.xml')); check('search box in the library', bool(m))
if m:
    b = list(map(int, m.groups())); sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(2); shot('keyboard'); sh('input text on'); time.sleep(1); check('typing finds the book', 'Options for one' in texts()); sh('input keyevent 67 67'); time.sleep(1); sh('input keyevent 4'); time.sleep(2)
    check('full screen after keyboard', bars_hidden())

# killed by Android while reading: comes back to the book, mark still there
tap('Continue reading'); time.sleep(5); sh('am force-stop in.prateek.nightstand'); sh('am start -W -n ' + A); time.sleep(9); shot('after-kill'); check('returns to the book after being killed', 'Working capital' in texts('Working capital'))

# home button straight after marking: saved without closing the book
y2 = min(H - H // 8, y + H // 5)
sh(f'input swipe {x} {y2} {x} {y2} 1000'); time.sleep(3); tap('Highlight Yellow'); sh('input keyevent 3'); time.sleep(8); d = pdf(); check('saved when leaving the app', d.count(b'/Highlight') >= 1 and b'/Underline' in d)
sh('am start -n ' + A); time.sleep(3); sh(f'input tap {x} {y}'); time.sleep(2); shot('tap-mark'); check('tapping a mark opens it', tap('Done', 3, exact=True)); time.sleep(1)
sh(f'input tap {W // 2} {H // 2}'); time.sleep(2); shot('menu'); check('menu opens', tap('Original page')); time.sleep(5); shot('original')
sh(f'input stylus swipe {W // 2} {y} {min(W - 20, W // 2 + W // 5)} {min(H - 20, y + H // 15)} 600'); time.sleep(2); shot('s-pen'); print('S Pen bar', 'Eraser' in texts()); tap('Stop drawing', 1)
sh(f'input swipe {W * 8 // 10} {H // 2} {W * 2 // 10} {H // 2} 150'); time.sleep(4); shot('original-page-2'); tap('Page', 1)

sh('settings put system accelerometer_rotation 0'); sh('settings put system user_rotation 1'); time.sleep(4); shot('landscape'); check('full screen in landscape', bars_hidden()); sh('settings put system user_rotation 0'); time.sleep(3); shot('back-to-portrait')
sh('input keyevent 4'); time.sleep(3); tap('Display settings'); tap('Night', exact=True); time.sleep(1); shot('night'); sh('input keyevent 4'); time.sleep(1)
sh('cmd connectivity airplane-mode enable'); time.sleep(2); tap('Continue reading'); time.sleep(4); shot('no-internet'); check('opens with no internet', 'could not' not in texts().lower()); sh('cmd connectivity airplane-mode disable')

# an article shared from the browser, a whole folder with a folder and a zip in it, rename a real file in the chosen folder, and the reading page
time.sleep(4); sh(f"am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Working capital https://en.wikipedia.org/wiki/Working_capital' -n {A}"); time.sleep(12); t = texts('current assets'); shot('article'); check('a shared article opens in the reader', 'current assets' in t); sh('input keyevent 4'); time.sleep(3)
raw = open('test/one.pdf', 'rb').read(); os.makedirs('up/Books/Finance', exist_ok=True); open('up/Books/Finance/Two.pdf', 'wb').write(raw + b'\n%2\n'); z = zipfile.ZipFile('up/Books/More.zip', 'w', zipfile.ZIP_DEFLATED); z.writestr('Three.pdf', raw + b'\n%3\n'); z.writestr('in/Lamp.epub', open('test/book.epub', 'rb').read()); z.close(); adb('push', 'up/Books', '/sdcard/Download/')
tap('Open', exact=True); tap('A whole folder'); time.sleep(3); shot('folder-picker'); tap('Books', exact=True); tap('Use this folder'); tap('Allow', exact=True); time.sleep(4); shot('folder-found'); tap('Import all'); t = texts('Import finished'); shot('imported'); check('a whole folder is imported, zip and all', '3 books added' in t); tap('Done', exact=True); shot('shelves')

# rename a real file in the chosen folder (Two.pdf -> Find the right name -> Rename) and verify after restart
check('the badly named book is there', tap('Options for Two', 8)); check('it offers to find the name', tap('Find the right name', 6)); time.sleep(6); shot('rename-offer')
if not tap('Rename', 6, exact=True): print('OFFER', texts()[:600])
time.sleep(4); names = sh('ls /sdcard/Download/Books/Finance'); check('the real file has a new name', names.strip().endswith('.pdf') and 'Two.pdf' not in names); print('NAME', names.strip())
sh('am force-stop in.prateek.nightstand'); sh('am start -W -n ' + A); time.sleep(8); new = re.sub(r'\.pdf$', '', names.strip()); t = texts(new.split(' - ')[0]); shot('after-rename-restart'); check('the book is still there under its new name', len(new) > 3 and new.split(' - ')[0] in t); check('no made-up author in the name', new == 'Reading the Statements')

tap('Your reading'); shot('stats'); tap('All books and articles'); t = texts('% read'); shot('reading'); check('the reading page shows what is left', bool(re.search(r'\d+% read, \d+% left', t))); tap('All books and articles'); check('a goal can be set', tap('Set a reading goal', 4) and tap('A year: more', 3) and tap('Save', 3, exact=True) and 'of 1 book' in texts('of 1 book')); shot('goal'); sh('input keyevent 4'); time.sleep(1)

# background sync foreground service: turn on, hide for >5 min, prove service runs & tick reached hidden page, turn off & prove stop
sh('pm grant in.prateek.nightstand android.permission.POST_NOTIFICATIONS')
sh('dumpsys deviceidle whitelist +in.prateek.nightstand')
tap('Connect Drive', 4); time.sleep(1); shot('bg-sheet')
check('background sync switch shown', tap('Keep running in the background', 4))
time.sleep(3); sh('input keyevent 4'); time.sleep(1)
d_on = sh('dumpsys activity service in.prateek.nightstand/.SyncService')
check('SyncService is running after turning switch on', 'running=true' in d_on)
sh('input keyevent 3') # send app to background
time.sleep(315) # wait past the 5-minute periodic Java tick
d_hid = sh('dumpsys activity service in.prateek.nightstand/.SyncService')
m_hid = re.search(r'hiddenDelivered=(\d+)', d_hid)
check('SyncService stayed running and delivered a sync tick while hidden', 'running=true' in d_hid and bool(m_hid) and int(m_hid.group(1)) >= 1)
sh('am start -n ' + A); time.sleep(3)
tap('Connect Drive', 4); time.sleep(1); tap('Keep running in the background', 4); time.sleep(3); sh('input keyevent 4'); time.sleep(1)
d_off = sh('dumpsys activity service in.prateek.nightstand/.SyncService')
check('SyncService stopped after turning switch off', 'running=true' not in d_off)

# Discover: opens and finds a book when Open Library is reachable (prints SKIPPED if Open Library itself is down)
if tap('Discover', 4):
    time.sleep(2); shot('discover')
    if tap('Books', 4, exact=True):
        go = [b for t, b in nodes() if t == 'Search' and b[2] > b[0]]; y = (go[-1][1] + go[-1][3]) // 2 if go else -1  # the box beside the Search button
        m = next((x for x in re.finditer(r'class="android.widget.EditText"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', sh('cat /sdcard/u.xml')) if int(x[2]) < y < int(x[4])), None)
        check('Discover has a search box', bool(m))
        if m:
            b = list(map(int, m.groups())); sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(1)
            sh('input text "Intelligent%sInvestor"'); time.sleep(1); tap('Search', 3, exact=True); time.sleep(8); shot('discover-search')
            dt = texts()
            if 'Could not reach' in dt or 'Offline' in dt:
                print('CHECK Discover online search SKIPPED (Open Library unreachable)')
            else:
                check('Discover finds a book online', 'Graham' in dt or 'Investor' in dt)
                check('a found book can be marked', tap('Reading', 3, exact=True)); tap('My books', 3, exact=True); shot('my-books'); check('it is on the Reading list', 'Reading (' in texts('Reading (') and 'Reading (0)' not in texts())
    sh('input keyevent 4'); time.sleep(1)
else:
    check('Discover button found', False)

# Course: opens with no internet, a lesson with its chart, Explain on a selection says what it sends before sending
sh('cmd connectivity airplane-mode enable'); time.sleep(2)
if tap('Course', 4, exact=True):
    check('the course opens with no internet', '280' in texts('of 280')); shot('course')
    check('a lesson opens', tap('Open lesson', 4)); time.sleep(3); shot('lesson'); check('the lesson has its words', 'Mark as done' in texts('Mark as done'))
    sh(f'input swipe {W // 2} {H * 8 // 10} {W // 2} {H * 3 // 10} 500'); time.sleep(2); shot('lesson-chart')
    sh(f'input swipe {W // 3} {H // 2} {W // 3} {H // 2} 1000'); time.sleep(2); shot('lesson-select'); t = texts('Explain'); check('a long press in a lesson offers Explain', 'Explain' in t); print('LESSON BAR', 'Explain' in t, 'Android bar', 'Select all' in t)
    if tap('Explain', 2, exact=True): time.sleep(2); shot('lesson-explain'); check('Explain asks before sending', 'Gemini. OK?' in texts('OK?')); sh('input keyevent 4'); time.sleep(1)
    for _ in range(4):
        if 'Your reading' in texts(): break
        sh('input keyevent 4'); time.sleep(1)
else: check('Course button found', False)
sh('cmd connectivity airplane-mode disable'); time.sleep(4)

# Look: Shelf view, paper page turn swipe (mid-turn shot), and Understand this page sheet
if not tap('Shelf', 3, exact=True): check('Shelf view is there', False)
else:
    time.sleep(1); shot('shelf')
    tap('Covers', 3, exact=True); time.sleep(0.5)
if not tap('Continue reading', 4): check('Continue reading is there', False)
else:
    time.sleep(2)
    # A finger that slides a little while pressing selects; the page must not start to turn
    sx, sy, sl = W * 45 // 100, H // 2, W * 4 // 100
    sh(f'input motionevent DOWN {sx} {sy}; sleep 0.15; input motionevent MOVE {sx - sl} {sy}; sleep 1.2; input motionevent MOVE {sx} {sy + H // 12}; sleep 0.4; input motionevent UP {sx} {sy + H // 12}'); time.sleep(1.5); shot('slide-select'); t = texts('Explain')
    check('a sliding finger selects instead of turning the page', 'Explain' in t and 'Copy' in t); sh(f'input tap {W // 2} {H // 4}'); time.sleep(1.5)
    # Slow swipe to capture mid-turn screenshot
    W, H = map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1]); before = texts()
    sh(f'input swipe {int(W*.85)} {int(H*.6)} {int(W*.2)} {int(H*.55)} 1500 &'); time.sleep(0.7); shot('midturn'); time.sleep(2)
    sh(f'input tap {W//2} {H//2}'); time.sleep(1); check('a finger turns the page', texts() != before); shot('after-turn')
    if not tap('Understand this page', 4): check('Understand this page is in the menu', False)
    else:
        time.sleep(1.5); shot('understand')
        check('Understand sheet shows Key sentences', 'Key sentences' in texts('Key sentences') or 'picture' in texts())
        sh('input keyevent 4'); time.sleep(0.5)
    sh('input keyevent 4'); time.sleep(1)

log = adb('logcat', '-d'); open('shots/log.txt', 'w').write('\n'.join(l for l in log.splitlines() if re.search(r'chromium|AndroidRuntime|[Nn]ightstand', l))[-60000:])
check('no crash', 'FATAL EXCEPTION' not in log or 'in.prateek' not in log[log.find('FATAL EXCEPTION'):][:600])
sh('am start -n ' + A); time.sleep(3); check('Drive button leads somewhere', tap('Open', exact=True) and tap('Connect Google Drive') and 'Google' in texts('Google')); shot('drive'); sh('input keyevent 4')
print('RESULT', 'PASS' if not fails else 'FAIL ' + ', '.join(fails)); sys.exit(1 if fails else 0)
