"""Split the three multi-channel effect recordings with the original driver.

Runs the existing offline reference harness in a project-local cache. Only its
Z80 RAM effect header is changed, selecting one of the original nine-byte track
records. Source ROM, scripts and recordings are never modified.
"""
import array, ctypes as C, hashlib, json, pathlib, shutil, struct, wave

project = pathlib.Path(__file__).resolve().parents[1]
workspace = project.parent
source = workspace/'audio-extracted/tools/render_audio.py'
cache = project/'build/audio-harness'
(cache/'source').mkdir(parents=True, exist_ok=True)
(cache/'tools/genesis').mkdir(parents=True, exist_ok=True)
shutil.copyfile(workspace/'audio-extracted/tools/genesis/genesis_plus_gx_libretro.dll',
                cache/'tools/genesis/genesis_plus_gx_libretro.dll')
# The harness's device/state interface only uses the standard library. Its
# optional NumPy export helpers are not called here.
module = {'__file__': str(source), '__name__': 'ak_audio_reference'}
exec(compile(source.read_text().replace('import numpy as np', 'np = None'), str(source), 'exec'), module)
module['ROOT'] = cache
e = module['Emulator']()
e.run(100)
e.find_zram()
baseline = e.save()
rom = module['ROM'].read_bytes()
assert hashlib.sha256(rom).hexdigest() == '2350db9a337486a673dcc82e6ca9885dc47793759b5ca884607448bd0259a948'
output = project/'runtime-assets/audio-stems'
output.mkdir(parents=True, exist_ok=True)
report = []

def render(ident, channel=None, frames=None):
    e.restore(baseline)
    e.chunks = []
    pointer = struct.unpack_from('<H', rom, 0x13cfa+0x11ea+(ident-0xa0)*2)[0]
    if channel is not None:
        header = bytes(e.ram()[pointer+1+channel*9:pointer+1+(channel+1)*9])
        C.c_uint8.from_address(e.zram+pointer).value = 1
        C.memmove(e.zram+pointer+1, header, 9)
    C.c_uint8.from_address(e.zram+0x1d05).value = ident
    inactive = None
    for frame in range(frames or round(e.fps*12)):
        e.run(1)
        if channel is not None and frame == 0:
            active=[i for i in range(4) if e.ram()[0x1e67+i*48]&128]
            assert active == [channel+2], (hex(ident),channel,active)
        if frames is None and not any(e.ram()[p]&128 for p in range(0x1e67,0x1f27,48)):
            if inactive is None: inactive = frame
            if frame-inactive >= round(e.fps*.25): break
    pcm = array.array('h', b''.join(e.chunks))
    return pcm, frame+1

try:
    for ident in (0xa6,0xaf,0xb7):
        full, frames = render(ident)
        channels = [render(ident, i, frames)[0] for i in range(2)]
        assert all(len(c)==len(full) for c in channels)
        difference = max(abs(full[i]-channels[0][i]-channels[1][i]) for i in range(len(full)))
        # Selecting a single track changes the Z80 initialization cycle count,
        # hence chip oscillator phase. Record the difference; do not claim the
        # isolated stems bit-exactly reconstruct the mixed reference recording.
        audible = [i//2 for i in range(0,len(full),2) if max(abs(full[i]),abs(full[i+1]))>3]
        first=max(0,min(audible)-round(e.rate*.005))
        last=min(len(full)//2,max(audible)+1+round(e.rate*.1))
        for channel,pcm in enumerate(channels):
            pcm=pcm[first*2:last*2]
            fade=min(round(e.rate*.01),len(pcm)//2)
            for i in range(fade):
                gain=1-i/(fade-1)
                for c in range(2):
                    p=len(pcm)-fade*2+i*2+c
                    pcm[p]=round(pcm[p]*gain)
            dest=output/f'{ident:02X}-slot-{channel+2}.wav'
            with wave.open(str(dest),'wb') as w:
                w.setnchannels(2);w.setsampwidth(2);w.setframerate(e.rate);w.writeframes(pcm.tobytes())
            report.append({'id':ident,'mask':1<<(channel+2),'file':'audio-stems/'+dest.name,
                           'samples':len(pcm)//2,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),
                           'recombinedMaxError':difference})
        print(f'{ident:02X}: isolated driver slots 2 and 3; recorded phase difference {difference}',flush=True)
finally:
    e.close()
(output/'manifest.json').write_text(json.dumps({'romSha256':hashlib.sha256(rom).hexdigest(),
    'method':'Original driver, single original track header in derived Z80 RAM; only selected slot active.',
    'limitation':'Isolation changes initialization cycle count and oscillator phase. Stems do not bit-exactly reconstruct the mixed export.',
    'stems':report},indent=2)+'\n')
