// Offline only. With a folder of new Flow exports, retain the timed game
// effects and generate the two drop-in files without touching the originals.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import movies from '../src/movies.json' with { type:'json' }

const ids = ['arrested','silenced']
const run = args => execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-y',...args], {stdio:'inherit'})
const probe = file => JSON.parse(execFileSync('ffprobe', [
  '-v','error','-show_streams','-of','json',file
])).streams.find(s=>s.codec_type==='video')

export function encode(id, out, source) {
  if (!ids.includes(id)) throw Error('Unknown slot')
  const stem = join(out, movies[id])
  const file = stem+'.mp4'
  const effects = join('assets','video',movies[id]+'.mp4')
  const frames = join(out,id)
  if (source) {
    if ([source,effects].some(f=>resolve(f)===resolve(file))) throw Error('Keep exports and output separate')
    const track = probe(source)
    if (!track || track.width*9!==track.height*16 || track.width<1280 ||
        !(Math.abs(+track.duration-8)<=.15)) throw Error('Expected a 16:9, 8 second HD clip for '+id)
  }
  mkdirSync(out,{recursive:true})
  const inputs = source
    ? ['-i',source,'-i',effects,'-map','0:v:0','-map','1:a:0']
    : ['-framerate','24','-i',join(frames,'%03d.jpg'),'-f','s16le','-ar','48000','-ac','1','-i',join(frames,'audio.s16')]
  const filter = source
    ? 'fps=24,scale=1280:720:out_range=tv:out_color_matrix=bt709,setsar=1,tpad=stop_mode=clone:stop_duration=0.2'
    : 'scale=in_range=full:out_range=tv:out_color_matrix=bt709'
  run(['-threads','1',...inputs,'-filter_threads','1','-vf',filter+',format=yuv420p',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
    '-c:v','libx264','-profile:v','main','-level','3.1','-preset','slow','-threads','2',
    '-g','48','-crf','24','-maxrate','1800k','-bufsize','2400k',
    ...(source ? ['-c:a','copy'] : ['-c:a','aac','-b:a','96k']),
    '-t','8','-movflags','+faststart',file])
  const track = probe(file)
  if (track.nb_frames!=='192' || track.pix_fmt!=='yuv420p') throw Error('Incomplete export '+file)
  run(['-threads','1','-ss',id==='silenced'?'1.9':'2.28','-i',file,
    '-frames:v','1','-q:v','3',stem+'-poster.jpg'])
  console.log(file,statSync(file).size,'bytes, 192 frames + poster')
}

if (fileURLToPath(import.meta.url)===process.argv[1]) {
  const dir = process.argv[2]
  const supplied = ids.filter(id=>dir && existsSync(join(dir,movies[id]+'.mp4')))
  if (!supplied.length) throw Error('Usage: node tools/ending-video.mjs <folder with ending-arrested.mp4 and/or ending-silenced.mp4>')
  for (const id of supplied) encode(id,'test-results/flow',join(dir,movies[id]+'.mp4'))
}
