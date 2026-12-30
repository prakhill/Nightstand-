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
def nodes(tries=4):
    for _ in range(tries):
        sh('rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml'); t = sh('cat /sdcard/u.xml'); i = t.find('<?xml')
        try: l = [(e.get('text') or e.get('content-desc') or '', list(map(int, re.findall(r'\d+', e.get('bounds'))))) for e in X.fromstring(t[i:t.rfind('>') + 1].encode()).iter('node')]
        except Exception as e: print('no picture of the screen yet', str(e)[:80]); time.sleep(2); continue
        # Android's own messages may come at any time, late on a slow machine: they are not the app's, put them away
        own = next((b for t, b in l if (t == 'Got it' and any('full screen' in q for q, _ in l)) or (t == 'Wait' and any("responding" in q for q, _ in l))), None)
        if any("Nightstand isn't responding" in t for t, _ in l): check('Nightstand never freezes', False) # its own freeze is a real fault, never put away in silence
        if not own: return l
        print('put away a message of Android:', [t for t, _ in l if t][:3]); sh(f'input tap {(own[0]+own[2])//2} {(own[1]+own[3])//2}'); time.sleep(2)
    return []
def wait(ok, secs=40, gap=1.5): # until it is so, never a guess in seconds: the machines at GitHub are sometimes five times slower
    end = time.time() + secs
    while True:
        r = ok()
        if r or time.time() > end: return r
        time.sleep(gap)
def find(text, exact, seen): return next((b for t, b in seen if (t.lower() == text.lower() if exact else text.lower() in t.lower()) and b[2] > b[0]), None)
def tap(text, tries=5, exact=False):
    for _ in range(tries):
        seen = nodes(); b = find(text, exact, seen)
        for _ in range(10): # a tap only when the button stands still
            if not b: break
            was = b; time.sleep(.5); b = find(text, exact, nodes())
            if b == was: break
        if b and text.startswith('Options for') and (b[1] + b[3]) // 2 > H * 3 // 4: # the round Open button floats over the lower part of the shelf: scroll the book up from under it
            sh(f'input swipe {W // 2} {H * 7 // 10} {W // 2} {H * 4 // 10} 600'); time.sleep(1.5); b = find(text, exact, nodes())
            if not b: continue
        if b and (b[1] + b[3]) // 2 > H - H // 10 and 'in.prateek.nightstand' in sh('dumpsys window | grep mCurrentFocus'): wait(bars_hidden, 20) # Android's app strip at the bottom would catch the tap and open another app
        if b: sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); print('tap', text); time.sleep(2); return True
        if any(t.lower() == text.lower() if exact else text.lower() in t.lower() for t, _ in seen): sh(f'input swipe {W // 2} {H * 7 // 10} {W // 2} {H * 4 // 10} 600') # it is further down: scroll like a finger does
        time.sleep(2)
    print('NOT FOUND', text, [t[:40] for t, _ in nodes() if t][:25]); shot('missing'); return False
fails = []
def check(name, good): print('CHECK', name, 'ok' if good else 'FAILED'); (None if good else fails.append(name)); return good
def pdf(): adb('pull', '/sdcard/Download/one.pdf', 'shots/after.pdf'); return open('shots/after.pdf', 'rb').read()
def texts(want=None, secs=25):
    end = time.time() + secs
    while True:
        t = ' '.join(t for t, _ in nodes())
        if (want in t if want else t.strip()) or time.time() > end: return t
        time.sleep(1.5)
def library(): # the library with nothing over it
    for _ in range(8):
        t = texts()
        if 'Notes from every book' in t: return True
        sh('input keyevent 4' if 'in.prateek.nightstand' in sh('cat /sdcard/u.xml') else 'am start -n ' + A); time.sleep(2)
    return False
def steps(goal, *taps, tries=3): # from the library, tap by tap, until this is on the screen; a tap that missed starts it over
    for k in range(tries):
        library()
        if all(tap(t, 4, exact=x) for t, x in taps) and goal in texts(goal): return True
        print('ONCE MORE', goal, k + 1)
    return False
def press(x, y, ok, how='', tries=3, secs=12): # touch the page itself until it answers
    for _ in range(tries):
        sh(f'input swipe {x} {y} {x} {y} 1000' if how == 'hold' else f'input tap {x} {y}')
        if wait(ok, secs): return True
    return False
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
for k in ('window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'): sh(f'settings put global {k} 0') # nothing slides while it is being tapped; on again for the page turn
sh('settings put secure immersive_mode_confirmations confirmed') # no "Viewing full screen" message over the app
adb('logcat', '-G', '16M'); adb('logcat', '-c'); print(sh('am start -W -n ' + A))
if 'Notes from every book' not in texts('Notes from every book', 90): # not in front: a crash of the app is a fault; closed by Android itself (Google Play Services restarts on a new device and takes others along) gets one more start
    d = adb('logcat', '-d', '-b', 'main,system,crash,events'); open('shots/first-start.txt', 'w').write('\n'.join(l for l in d.splitlines() if re.search(r'nightstand|Activity(Task)?Manager|[aw]m_[a-z]|AndroidRuntime|lowmemorykiller|DEBUG', l))[-900000:]); why = [l for l in d.splitlines() if 'in.prateek.nightstand' in l and re.search(r'am_kill|am_crash|am_anr|am_proc_died|Killing|Force stopping|has died|FATAL|Fatal signal', l)]
    print('NOT IN FRONT after the first start:', *(why[-8:] or ['no reason in the log']), sep='\n  '); print(sh('dumpsys activity exit-info in.prateek.nightstand')[:1500]); shot('first-start')
    check('the app did not crash at the start', not re.search(r'(am_crash|am_anr)[^\n]*in\.prateek|Process: in\.prateek\.nightstand|>>> in\.prateek\.nightstand[^\n]* <<<', d)); sh('am start -W -n ' + A)
    check('the library opens', 'Notes from every book' in texts('Notes from every book', 90))
shot('library')
check('full screen on start (status and nav bars hidden)', wait(bars_hidden))

found = steps('one.pdf', ('Open', True), ('This device or another app', False)); shot('picker')
check('pdf listed in Downloads', found and tap('one.pdf', 5, exact=True)); t = texts('Working capital', 60); shot('book'); check('book text shown', 'Working capital' in t)
check('full screen after file picker', wait(bars_hidden))

sh('cmd connectivity airplane-mode enable'); time.sleep(3) # the dictionary must work with no internet at all
ok = press(x, y, lambda: re.search(r'\b(noun|verb|adjective|adverb)\b', texts()), 'hold'); shot('meaning'); t = texts(); check('meaning shown with no internet', bool(ok)); check('no Android copy bar over it', 'Read aloud' not in t and 'Select all' not in t)
sh('cmd connectivity airplane-mode disable'); check('underline button', tap('Underline')); shot('underlined'); library(); shot('saved')
check('underline saved inside the PDF', wait(lambda: all(k in pdf() for k in (b'NightstandMarks', b'/Underline')), 60, 3))

# keyboard open & close in library search: bars must stay hidden after keyboard closes
nodes(); m = re.search(r'class="android.widget.EditText"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', sh('cat /sdcard/u.xml')); check('search box in the library', bool(m))
if m:
    b = list(map(int, m.groups())); sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); wait(lambda: 'mInputShown=true' in sh('dumpsys input_method'), 20); shot('keyboard'); sh('input text on'); check('typing finds the book', 'Options for one' in texts('Options for one')); sh('input keyevent 67 67'); time.sleep(1)
    if 'mInputShown=true' in sh('dumpsys input_method'): sh('input keyevent 4')
    check('full screen after keyboard', wait(bars_hidden))

# killed by Android while reading: comes back to the book, mark still there
steps('Working capital', ('Continue reading', False)); time.sleep(5); sh('am force-stop in.prateek.nightstand'); sh('am start -W -n ' + A); t = texts('Working capital', 60); shot('after-kill'); check('returns to the book after being killed', 'Working capital' in t and 'Notes from every book' not in t)

# home button straight after marking: saved without closing the book
y2 = min(H - H // 8, y + H // 5)
press(x, y2, lambda: 'Highlight Yellow' in texts(), 'hold'); tap('Highlight Yellow'); sh('input keyevent 3'); check('saved when leaving the app', wait(lambda: all(k in pdf() for k in (b'/Squiggly', b'/Underline')), 60, 3))
sh('am start -W -n ' + A); texts('Working capital'); check('full screen after the home button', wait(bars_hidden)); ok = press(x, y, lambda: find('Done', True, nodes())); shot('tap-mark'); done = tap('Done', 3, exact=True)
if 'in.prateek.nightstand' not in sh('dumpsys window | grep mCurrentFocus'): print('ANOTHER APP CAME IN FRONT', sh('dumpsys window | grep mCurrentFocus')); shot('other-app'); sh('am start -W -n ' + A); wait(bars_hidden); done = tap('Done', 3, exact=True)
check('tapping a mark opens it', ok and done); wait(lambda: not find('Done', True, nodes()))
ok = press(W // 2, H // 2, lambda: 'Original page' in texts()); shot('menu'); check('menu opens', ok and tap('Original page')); time.sleep(5); shot('original')
sh(f'input stylus swipe {W // 2} {y} {min(W - 20, W // 2 + W // 5)} {min(H - 20, y + H // 15)} 600'); time.sleep(2); shot('s-pen'); print('S Pen bar', 'Eraser' in texts()); tap('Stop drawing', 1)
sh(f'input swipe {W * 8 // 10} {H // 2} {W * 2 // 10} {H // 2} 150'); time.sleep(4); shot('original-page-2'); tap('Page', 1)

sh('settings put system accelerometer_rotation 0'); sh('settings put system user_rotation 1'); time.sleep(4); shot('landscape'); check('full screen in landscape', wait(bars_hidden)); sh('settings put system user_rotation 0'); time.sleep(3); shot('back-to-portrait')
library(); tap('Display settings'); tap('Night', exact=True); time.sleep(1); shot('night')
sh('cmd connectivity airplane-mode enable'); ok = steps('of 14', ('Continue reading', False)); shot('no-internet'); check('opens with no internet', ok and 'could not' not in texts().lower()); sh('cmd connectivity airplane-mode disable')

# an article shared from the browser, a whole folder with a folder and a zip in it, rename a real file in the chosen folder, and the reading page
wait(lambda: re.search(r'Active default network: \d', sh('dumpsys connectivity')), 40); library(); sh(f"am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'Working capital https://en.wikipedia.org/wiki/Working_capital' -n {A}"); t = texts('current assets', 90); shot('article'); check('a shared article opens in the reader', 'current assets' in t)
raw = open('test/one.pdf', 'rb').read(); os.makedirs('up/Books/Finance', exist_ok=True); open('up/Books/Finance/Two.pdf', 'wb').write(raw + b'\n%2\n'); z = zipfile.ZipFile('up/Books/More.zip', 'w', zipfile.ZIP_DEFLATED); z.writestr('Three.pdf', raw + b'\n%3\n'); z.writestr('in/Lamp.epub', open('test/book.epub', 'rb').read()); z.close(); adb('push', 'up/Books', '/sdcard/Download/')
steps('Books', ('Open', True), ('A whole folder', False)); shot('folder-picker'); tap('Books', exact=True); tap('Use this folder'); tap('Allow', exact=True); texts('Import all', 60); shot('folder-found'); tap('Import all'); t = texts('Import finished', 120); shot('imported'); check('a whole folder is imported, zip and all', '3 books added' in t); tap('Done', exact=True); shot('shelves')

# rename a real file in the chosen folder (Two.pdf -> Find the right name -> Rename) and verify after restart
check('the badly named book is there', steps('Find the right name', ('Options for Two', False))); check('it offers to find the name', tap('Find the right name', 6)); wait(lambda: find('Rename', True, nodes()), 60); shot('rename-offer')
if not tap('Rename', 6, exact=True): print('OFFER', texts()[:600])
wait(lambda: (lambda l: '.pdf' in l and 'Two.pdf' not in l)(sh('ls /sdcard/Download/Books/Finance')), 40); names = sh('ls /sdcard/Download/Books/Finance'); check('the real file has a new name', names.strip().endswith('.pdf') and 'Two.pdf' not in names); print('NAME', names.strip())
sh('am force-stop in.prateek.nightstand'); sh('am start -W -n ' + A); texts('Notes from every book', 60); new = re.sub(r'\.pdf$', '', names.strip()); t = texts(new.split(' - ')[0]); shot('after-rename-restart'); check('the book is still there under its new name', len(new) > 3 and new.split(' - ')[0] in t); check('no made-up author in the name', new == 'Reading the Statements')

steps('All books and articles', ('Your reading', False)); shot('stats'); tap('All books and articles'); t = texts('% read'); shot('reading'); check('the reading page shows what is left', bool(re.search(r'\d+% read, \d+% left', t))); tap('All books and articles'); check('a goal can be set', tap('Set a reading goal', 4) and tap('A year: more', 3) and tap('Save', 3, exact=True) and 'of 1 book' in texts('of 1 book')); shot('goal')

# background sync foreground service: turn on, hide for >5 min, prove service runs & tick reached hidden page, turn off & prove stop
sh('pm grant in.prateek.nightstand android.permission.POST_NOTIFICATIONS')
sh('dumpsys deviceidle whitelist +in.prateek.nightstand')
SVC = 'dumpsys activity service in.prateek.nightstand/.SyncService'
ok = steps('Keep running in the background', ('Connect Drive', False)); shot('bg-sheet')
check('background sync switch shown', ok and tap('Keep running in the background', 4))
check('SyncService is running after turning switch on', wait(lambda: 'running=true' in sh(SVC)))
sh('input keyevent 3') # send app to background
time.sleep(305) # wait past the 5-minute periodic Java tick
ticked = lambda: (lambda d: 'running=true' in d and re.search(r'hiddenDelivered=[1-9]', d))(sh(SVC))
check('SyncService stayed running and delivered a sync tick while hidden', bool(wait(ticked, 90, 5)))
sh('am start -W -n ' + A); steps('Keep running in the background', ('Connect Drive', False)); tap('Keep running in the background', 4)
check('SyncService stopped after turning switch off', wait(lambda: 'running=true' not in sh(SVC)))

# Discover: opens and finds a book when Open Library is reachable (prints SKIPPED if Open Library itself is down)
if steps('My books', ('Discover', False)):
    shot('discover')
    if tap('Books', 4, exact=True):
        go = [b for t, b in nodes() if t == 'Search' and b[2] > b[0]]; y = (go[-1][1] + go[-1][3]) // 2 if go else -1  # the box beside the Search button
        m = next((x for x in re.finditer(r'class="android.widget.EditText"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', sh('cat /sdcard/u.xml')) if int(x[2]) < y < int(x[4])), None)
        check('Discover has a search box', bool(m))
        if m:
            b = list(map(int, m.groups())); sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(2)
            sh('input text "Intelligent%sInvestor"'); time.sleep(1); tap('Search', 3, exact=True); dt = wait(lambda: (lambda t: t if re.search('Graham|Could not reach|Offline', t) else '')(texts()), 60) or texts(); shot('discover-search')
            if 'Could not reach' in dt or 'Offline' in dt:
                print('CHECK Discover online search SKIPPED (Open Library unreachable)')
            else:
                check('Discover finds a book online', 'Graham' in dt or 'Investor' in dt)
                check('a found book can be marked', tap('Reading', 3, exact=True)); tap('My books', 3, exact=True); shot('my-books'); check('it is on the Reading list', 'Reading (' in texts('Reading (') and 'Reading (0)' not in texts())
else:
    check('Discover button found', False)

# Course: opens with no internet, a lesson with its chart, Explain on a selection says what it sends before sending
sh('cmd connectivity airplane-mode enable'); time.sleep(2)
if steps('of 280', ('Course', True)):
    check('the course opens with no internet', True); shot('course')
    check('a lesson opens', tap('Open lesson', 4)); t = texts('Mark as done'); shot('lesson'); check('the lesson has its words', 'Mark as done' in t)
    sh(f'input swipe {W // 2} {H * 8 // 10} {W // 2} {H * 3 // 10} 500'); time.sleep(2); shot('lesson-chart')
    press(W // 3, H // 2, lambda: find('Explain', True, nodes()), 'hold'); shot('lesson-select'); t = texts(); check('a long press in a lesson offers Explain', 'Explain' in t); print('LESSON BAR', 'Explain' in t, 'Android bar', 'Select all' in t)
    if tap('Explain', 2, exact=True): t = texts('OK?'); shot('lesson-explain'); check('Explain asks before sending', 'Gemini. OK?' in t)
    check('Back leads from the lesson to the library', library())
else: check('Course button found', False)
sh('cmd connectivity airplane-mode disable'); time.sleep(4)

# Look: Shelf view, paper page turn swipe (mid-turn shot), and Understand this page sheet
library()
if not tap('Shelf', 3, exact=True): check('Shelf view is there', False)
else:
    time.sleep(1); shot('shelf')
    tap('Covers', 3, exact=True); time.sleep(0.5)
sh('settings put global animator_duration_scale 1') # the page turn is looked at as it moves
if not steps('Working capital', ('Continue reading', False)): check('Continue reading is there', False)
else:
    time.sleep(4)
    # A finger that slides a little while pressing selects; the page must not start to turn
    sx, sy, sl = W * 45 // 100, H // 2, W * 4 // 100
    sh(f'input motionevent DOWN {sx} {sy}; sleep 0.15; input motionevent MOVE {sx - sl} {sy}; sleep 1.2; input motionevent MOVE {sx} {sy + H // 12}; sleep 0.4; input motionevent UP {sx} {sy + H // 12}'); t = texts('Explain'); shot('slide-select')
    check('a sliding finger selects instead of turning the page', 'Explain' in t and 'Copy' in t); sh(f'input tap {W // 2} {H // 4}'); wait(lambda: not find('Explain', True, nodes()), 15); time.sleep(1.5)
    # Slow swipe to capture mid-turn screenshot
    W, H = map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1]); before = texts()
    sh(f'input swipe {int(W*.85)} {int(H*.6)} {int(W*.2)} {int(H*.55)} 1500 &'); time.sleep(0.7); shot('midturn'); check('a finger turns the page', wait(lambda: texts() != before, 20)); shot('after-turn'); sh('settings put global animator_duration_scale 0')
    if not (press(W // 2, H // 2, lambda: 'This page in simple words' in texts()) and tap('This page in simple words', 4)): check('the bulb is at the top of the page', False)
    else:
        t = texts('sent to Google Gemini'); shot('bulb'); check('the bulb asks once before anything is sent', 'sent to Google Gemini' in t)

# The app is closed: Android starts the news round by itself, and it comes to its end
if int(sh('getprop ro.build.version.sdk').strip() or 0) >= 28:
    J = 'in.prateek.nightstand 41'; sh('input keyevent 3'); time.sleep(2); sh('am kill in.prateek.nightstand'); time.sleep(1); check('the news round is planned', 'waiting' in sh('cmd jobscheduler get-job-state ' + J)); sh('cmd jobscheduler run -f ' + J); time.sleep(3)
    check('it works while the app is closed and ends by itself', bool(wait(lambda: 'active' not in sh('cmd jobscheduler get-job-state ' + J), 110, 5)))
log = adb('logcat', '-d'); open('shots/log.txt', 'w').write('\n'.join(l for l in log.splitlines() if re.search(r'chromium|AndroidRuntime|[Nn]ightstand', l))[-60000:])
check('no crash', 'FATAL EXCEPTION' not in log or 'in.prateek' not in log[log.find('FATAL EXCEPTION'):][:600])
check('Drive button leads somewhere', steps('Connect once', ('Open', True), ('Connect Google Drive', False))); shot('drive')
print('RESULT', 'PASS' if not fails else 'FAIL ' + ', '.join(fails)); sys.exit(1 if fails else 0)
