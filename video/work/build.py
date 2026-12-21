import subprocess, os, json

CLEAN = '/home/ubuntu/screencasts/cloakvest-final-demo-pass/cloakvest-clean.mp4'
OUT_W, OUT_H = 1280, 960
# crop centered content column from 2560x1920: keep center 2048x1920 then scale
CROP = "crop=2048:1920:256:0"

def sh(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    if r.returncode != 0:
        print('FAIL:', cmd[:120]); print(r.stderr[-500:]); raise SystemExit(1)

def dur(f):
    return float(subprocess.check_output(f"ffprobe -v error -show_entries format=duration -of csv=p=0 '{f}'", shell=True).strip())

# ---- title card renderings (PIL) ----
from PIL import Image, ImageDraw, ImageFont
BG = (10, 14, 20); GOLD = (240, 185, 11); WHITE = (232, 238, 247); MUTED = (143, 163, 189); TEAL = (45, 212, 191)
def font(sz, bold=True):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        if os.path.exists(p): return ImageFont.truetype(p, sz)
    return ImageFont.load_default()

def wrap(draw, text, fnt, width):
    words = text.split(); lines = []; cur = ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=fnt) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def card(fname, lines_spec):
    im = Image.new('RGB', (OUT_W, OUT_H), BG)
    d = ImageDraw.Draw(im)
    total_h = sum(len(wrap(d, t, font(sz), OUT_W - 200)) * (sz + 14) + gap for t, sz, _, gap in lines_spec)
    y = (OUT_H - total_h) // 2
    for text, sz, color, gap in lines_spec:
        fnt = font(sz)
        for line in wrap(d, text, fnt, OUT_W - 200):
            w = d.textlength(line, font=fnt)
            d.text(((OUT_W - w) / 2, y), line, font=fnt, fill=color)
            y += sz + 14
        y += gap
    im.save(fname)

# hook card
card('card_hook.png', [
    ("You wouldn't publish your payroll", 54, WHITE, 0),
    ("to prove you paid it.", 54, GOLD, 30),
    ("Every vesting contract on-chain today does exactly that.", 26, MUTED, 0),
])
# closing card
card('card_close.png', [
    ("The books stay private.", 44, WHITE, 0),
    ("The proof stays public.", 44, GOLD, 26),
    ("CloakVest — built on BNB Chain, powered by the Zama Protocol", 24, MUTED, 8),
    ("cloakvest.vercel.app", 28, TEAL, 0),
])

# ---- segment assembly ----
# (outfile, vo, visual_spec)
# visual spec: ('card', png, duration) or ('footage', start, end, target_dur)
segs = [
    ('s1', '01_hook.mp3',          ('card', 'card_hook.png', None)),
    ('s2', '02_problem.mp3',       ('footage', 1.0, 12.5, None)),     # landing scroll part
    ('s3', '03_intro.mp3',         ('footage', 12.5, 20.0, None)),    # scroll end + app open
    ('s4', '04_demo_company.mp3',  ('footage', 20.0, 40.0, None)),    # company create
    ('s5', '05_demo_claim.mp3',    ('footage', 40.0, 53.5, None)),    # beneficiary claim
    ('s6', '06_demo_audit_close.mp3', ('footage', 53.5, 67.9, None)), # grant + decrypt
]
card_close_extra = 6.0  # closing card appended after s6 with silence tail

final_videos = []
timeline = []
t_cursor = 0.0
for name, vo, spec in segs:
    vlen = dur(vo) + 0.35  # tiny air after each segment
    if spec[0] == 'card':
        sh(f"ffmpeg -v error -loop 1 -i {spec[1]} -t {vlen:.3f} -vf 'scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -c:v libx264 -preset fast -crf 20 -y {name}_v.mp4")
    else:
        _, st, en, _ = spec
        src_len = en - st
        # slow footage if needed to fill vlen; max slowdown 1.9x, else freeze tail
        if src_len >= vlen:
            vf = f"trim=start=0,end={vlen:.3f},setpts=PTS-STARTPTS"
            speed_input = src_len  # just trim
            sh(f"ffmpeg -v error -ss {st} -i '{CLEAN}' -t {vlen:.3f} -vf '{CROP},scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -an -c:v libx264 -preset fast -crf 20 -y {name}_v.mp4")
        else:
            ratio = vlen / src_len
            if ratio <= 1.65:
                # slow uniformly
                sh(f"ffmpeg -v error -ss {st} -t {src_len} -i '{CLEAN}' -vf '{CROP},scale={OUT_W}:{OUT_H},setpts={ratio:.4f}*PTS,fps=30,format=yuv420p' -an -c:v libx264 -preset fast -crf 20 -y {name}_v.mp4")
                actual = src_len * ratio
                if actual < vlen - 0.05:
                    # freeze tiny remainder — skip, close enough: pad with clone of last frame via tpad
                    extra = vlen - actual
                    sh(f"ffmpeg -v error -i {name}_v.mp4 -vf 'tpad=stop_mode=clone:stop={extra + 0.1:.3f}' -c:v libx264 -preset fast -crf 20 -y {name}_v2.mp4 && mv {name}_v2.mp4 {name}_v.mp4")
            else:
                # play at 1.65x slowdown, freeze the rest
                slow = 1.65
                played = src_len * slow
                extra = vlen - played
                sh(f"ffmpeg -v error -ss {st} -t {src_len} -i '{CLEAN}' -vf '{CROP},scale={OUT_W}:{OUT_H},setpts={slow}*PTS,fps=30,format=yuv420p,tpad=stop_mode=clone:stop={extra + 0.1:.3f}' -an -c:v libx264 -preset fast -crf 20 -y {name}_v.mp4")
    # normalize exact duration
    vd = dur(f'{name}_v.mp4')
    if vd > vlen + 0.1:
        sh(f"ffmpeg -v error -i {name}_v.mp4 -t {vlen:.3f} -c:v libx264 -preset fast -crf 20 -y {name}_vt.mp4 && mv {name}_vt.mp4 {name}_v.mp4")
    print(name, 'vo', round(dur(vo),2), 'video', round(dur(f'{name}_v.mp4'),2))
    final_videos.append((name, vo, vlen))

# closing card segment with silence
sh(f"ffmpeg -v error -loop 1 -i card_close.png -t {card_close_extra} -vf 'scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -c:v libx264 -preset fast -crf 20 -y s7_v.mp4")

# concat visuals
with open('concat.txt', 'w') as f:
    for name, vo, vlen in final_videos:
        f.write(f"file '{name}_v.mp4'\n")
    f.write("file 's7_v.mp4'\n")
sh("ffmpeg -v error -f concat -safe 0 -i concat.txt -c copy -y visual_all.mp4")
print('visual total', round(dur('visual_all.mp4'), 2))

# concat audio with small gaps, plus silence tail for closing card
gap = 0.35
adelay = []
t = 0.0
inputs = []
filter_parts = []
for i, (name, vo, vlen) in enumerate(final_videos):
    inputs.append(f"-i {vo}")
    ms = int(round(t * 1000))
    filter_parts.append(f"[{i}:a]adelay={ms}|{ms},apad=whole_dur={t + dur(vo) + gap:.3f}[a{i}]")
    t += vlen
# silence for closing card
total_audio = t + card_close_extra
mix = ''.join(f"[a{i}]" for i in range(len(final_videos)))
fc = ';'.join(filter_parts) + f";{mix}amix=inputs={len(final_videos)}:normalize=0,apad=whole_dur={total_audio:.3f}[out]"
sh(f"ffmpeg -v error {' '.join(inputs)} -filter_complex \"{fc}\" -map '[out]' -t {total_audio:.3f} -c:a aac -b:a 160k -y voice_all.m4a")
print('audio total', round(dur('voice_all.m4a'), 2))

sh("ffmpeg -v error -i visual_all.mp4 -i voice_all.m4a -c:v copy -c:a copy -shortest -y ../cloakvest-pitch.mp4")
print('FINAL', round(dur('../cloakvest-pitch.mp4'), 2), 'sec')
