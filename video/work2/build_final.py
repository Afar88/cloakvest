import subprocess, os

RAW = 'rawvid4/' + os.listdir('rawvid4')[0]
OUT_W, OUT_H = 1280, 960
TAIL = 0.35

def sh(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    if r.returncode != 0:
        print('FAIL:', cmd[:150]); print(r.stderr[-400:]); raise SystemExit(1)

def dur(f):
    return float(subprocess.check_output(f"ffprobe -v error -show_entries format=duration -of csv=p=0 '{f}'", shell=True).strip())

# webm is 1920x1440 — crop mild side margins, keep full height
CROPX = "crop=1680:1440:120:0"

# (name, vo, start, end) in raw footage seconds; card segments use None
segs = [
    ('s1', '01_hook.mp3',            ('card', 'card_hook.png')),
    ('s2', '02_problem.mp3',         ('footage', 6.6, 27.0)),
    ('s3', '03_intro.mp3',           ('footage', 27.2, 44.5)),
    ('s4', '04_demo_company.mp3',    ('footage', 44.5, 66.8)),
    ('s5', '05_demo_claim.mp3',      ('footage', 70.0, 87.5)),
    ('s6', '06_demo_audit_close.mp3',('footage', 87.5, 116.0)),
]

entries = []
for name, vo, spec in segs:
    target = dur(vo) + TAIL
    if spec[0] == 'card':
        sh(f"ffmpeg -v error -loop 1 -i {spec[1]} -t {target:.3f} -vf 'scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -c:v libx264 -preset fast -crf 20 -y {name}_v.mp4")
    else:
        _, st, en = spec
        src = en - st
        if src >= target:
            sh(f"ffmpeg -v error -ss {st} -i '{RAW}' -t {target:.3f} -vf '{CROPX},scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -an -c:v libx264 -preset fast -crf 20 -y {name}_v.mp4")
        else:
            slow = min(1.6, target / src)
            played = src * slow
            if played > target: slow = target / src; played = target
            freeze = target - played
            sh(f"ffmpeg -v error -ss {st} -t {src} -i '{RAW}' -vf '{CROPX},scale={OUT_W}:{OUT_H},setpts={slow:.5f}*PTS,fps=30,format=yuv420p' -an -c:v libx264 -preset fast -crf 20 -y {name}_main.mp4")
            if freeze > 0.1:
                sh(f"ffmpeg -v error -ss {en - 0.2:.2f} -i '{RAW}' -frames:v 1 -vf '{CROPX},scale={OUT_W}:{OUT_H}' -y {name}_last.png")
                sh(f"ffmpeg -v error -loop 1 -i {name}_last.png -t {freeze + 0.05:.3f} -vf 'scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -c:v libx264 -preset fast -crf 20 -y {name}_frz.mp4")
                sh(f"printf \"file '{name}_main.mp4'\\nfile '{name}_frz.mp4'\\n\" > {name}_cc.txt && ffmpeg -v error -f concat -safe 0 -i {name}_cc.txt -c copy -y {name}_v.mp4")
            else:
                sh(f"mv {name}_main.mp4 {name}_v.mp4")
    vd = dur(f'{name}_v.mp4')
    if vd > target + 0.05:
        sh(f"ffmpeg -v error -i {name}_v.mp4 -t {target:.3f} -c:v libx264 -preset fast -crf 20 -y {name}_t.mp4 && mv {name}_t.mp4 {name}_v.mp4")
    entries.append((name, vo, target))
    print(name, 'target', round(target, 2), 'actual', round(dur(f'{name}_v.mp4'), 2))

# closing card 6s
sh(f"ffmpeg -v error -loop 1 -i card_close.png -t 6 -vf 'scale={OUT_W}:{OUT_H},fps=30,format=yuv420p' -c:v libx264 -preset fast -crf 20 -y s7_v.mp4")

# concat all visuals
with open('concat_all.txt', 'w') as f:
    for name, vo, _ in entries:
        f.write(f"file '{name}_v.mp4'\n")
    f.write("file 's7_v.mp4'\n")
sh("ffmpeg -v error -f concat -safe 0 -i concat_all.txt -c copy -y visual_all.mp4")

# concat VO audio in same order, with silence padding to match each visual length + gapless join
# simpler: build audio with adelay offsets
offsets = []
t = 0.0
for name, vo, target in entries:
    offsets.append((vo, t))
    t += target
# close card has no VO
inputs = ' '.join(f"-i {vo}" for vo, _ in offsets)
adl = ';'.join(f"[{i}:a]adelay={int(o*1000)}|{int(o*1000)}[a{i}]" for i, (_, o) in enumerate(offsets))
mix = ''.join(f"[a{i}]" for i in range(len(offsets))) + f"amix=inputs={len(offsets)}:normalize=0"
sh(f"ffmpeg -v error {inputs} -filter_complex '{adl};{mix}' -c:a aac -b:a 128k -y voice_all.m4a")

# final mux
sh("ffmpeg -v error -i visual_all.mp4 -i voice_all.m4a -c:v copy -c:a copy -shortest -y cloakvest-pitch-v2.mp4")
print('FINAL duration:', round(dur('cloakvest-pitch-v2.mp4'), 1), 's')
