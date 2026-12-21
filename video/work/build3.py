import subprocess, os

CLEAN = '/home/ubuntu/screencasts/cloakvest-final-demo-pass/cloakvest-clean.mp4'
OUT_W, OUT_H = 1280, 960
CROP = "crop=2048:1920:256:0"

def sh(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    if r.returncode != 0:
        print('FAIL:', cmd[:150]); print(r.stderr[-400:]); raise SystemExit(1)

def dur(f):
    return float(subprocess.check_output(f"ffprobe -v error -show_entries format=duration -of csv=p=0 '{f}'", shell=True).strip())

# segments: exact visual duration must equal VO length + tail air
WIDE = "crop=2048:1920:256:0"
TIGHT = "crop=1664:1248:448:200"
segs = [
    ('s1', '01_hook.mp3',             ('card', 'card_hook.png', None)),
    ('s2', '02_problem.mp3',          ('footage', 1.0, 12.5, WIDE)),
    ('s3', '03_intro.mp3',            ('footage', 12.5, 20.0, WIDE)),
    ('s4', '04_demo_company.mp3',     ('footage', 20.0, 40.0, TIGHT)),
    ('s5', '05_demo_claim.mp3',       ('footage', 40.0, 53.5, TIGHT)),
    ('s6', '06_demo_audit_close.mp3', ('footage', 53.5, 67.9, TIGHT)),
]
TAIL = 0.35

entries = []
for name, vo, spec in segs:
    target = dur(vo) + TAIL
    if spec[0] == 'card':
        sh(f"ffmpeg -v error -loop 1 -i {spec[1]} -t {target:.3f} -vf 'scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -c:v libx264 -preset fast -crf 20 -y {name}_v.mp4")
    else:
        _, st, en, CROPX = spec
        src = en - st
        if src >= target:
            sh(f"ffmpeg -v error -ss {st} -i '{CLEAN}' -t {target:.3f} -vf '{CROPX},scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -an -c:v libx264 -preset fast -crf 20 -y {name}_v.mp4")
        else:
            # choose slowdown so that slowed length <= target, freeze remainder with still frame
            slow = min(1.6, target / src)
            played = src * slow
            if played > target: slow = target / src; played = target
            freeze = target - played
            sh(f"ffmpeg -v error -ss {st} -t {src} -i '{CLEAN}' -vf '{CROPX},scale={OUT_W}:{OUT_H},setpts={slow:.5f}*PTS,fps=30,format=yuv420p' -an -c:v libx264 -preset fast -crf 20 -y {name}_main.mp4")
            if freeze > 0.1:
                # extract true last frame of the slowed part: last second of source
                sh(f"ffmpeg -v error -ss {en - 0.2:.2f} -i '{CLEAN}' -frames:v 1 -vf '{CROPX},scale={OUT_W}:{OUT_H}' -y {name}_last.png")
                sh(f"ffmpeg -v error -loop 1 -i {name}_last.png -t {freeze + 0.05:.3f} -vf 'scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -c:v libx264 -preset fast -crf 20 -y {name}_frz.mp4")
                sh(f"printf \"file '{name}_main.mp4'\\nfile '{name}_frz.mp4'\\n\" > {name}_cc.txt && ffmpeg -v error -f concat -safe 0 -i {name}_cc.txt -c copy -y {name}_v.mp4")
            else:
                sh(f"mv {name}_main.mp4 {name}_v.mp4")
    # enforce exact length by trimming excess
    vd = dur(f'{name}_v.mp4')
    if vd > target + 0.05:
        sh(f"ffmpeg -v error -i {name}_v.mp4 -t {target:.3f} -c:v libx264 -preset fast -crf 20 -y {name}_t.mp4 && mv {name}_t.mp4 {name}_v.mp4")
    entries.append((name, vo, target))
    print(name, 'target', round(target, 2), 'actual', round(dur(f'{name}_v.mp4'), 2))

# closing card 6s
sh(f"ffmpeg -v error -loop 1 -i card_close.png -t 6 -vf 'scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -c:v libx264 -preset fast -crf 20 -y s7_v.mp4")

with open('concat.txt', 'w') as f:
    for name, vo, target in entries:
        f.write(f"file '{name}_v.mp4'\n")
    f.write("file 's7_v.mp4'\n")
sh("ffmpeg -v error -f concat -safe 0 -i concat.txt -c copy -y visual_all.mp4")
vtotal = dur('visual_all.mp4')
print('visual total', round(vtotal, 2))

# audio: each VO starts exactly at the cumulative boundary of exact target durations
inputs, filter_parts, mixins = [], [], []
t = 0.0
for i, (name, vo, target) in enumerate(entries):
    inputs.append(f"-i {vo}")
    ms = int(round(t * 1000))
    filter_parts.append(f"[{i}:a]adelay={ms}|{ms}[a{i}]")
    mixins.append(f"[a{i}]")
    t += target
total_audio = t + 6.0
fc = ';'.join(filter_parts) + ';' + ''.join(mixins) + f"amix=inputs={len(entries)}:normalize=0,apad=whole_dur={total_audio:.3f}[out]"
sh(f"ffmpeg -v error {' '.join(inputs)} -filter_complex \"{fc}\" -map '[out]' -t {total_audio:.3f} -c:a aac -b:a 160k -y voice_all.m4a")
print('audio total', round(dur('voice_all.m4a'), 2))

sh("ffmpeg -v error -i visual_all.mp4 -i voice_all.m4a -c:v copy -c:a aac -y ../cloakvest-pitch.mp4")
print('FINAL', round(dur('../cloakvest-pitch.mp4'), 2), 'sec')
