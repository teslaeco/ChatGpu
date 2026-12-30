// node interactive_weather.cjs work-dir original-weather.mp4 output.mp4
// work-dir must contain the raw weather.rgb, sea.raw and mist.raw from the
// original plate and trailer builds. The 24 s movie itself is never modified.
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const {createCanvas} = require('@napi-rs/canvas')
const {makeStage} = require('./trailer_stage.cjs')
const {atmosphere, rain} = require('./trailer_mist.cjs')
const {smooth} = require('./trailer_motion.cjs')

const fps = 16, width = 1280, height = 720
// Closed GOPs in the original video start at 1.000 s and 5.8125 s.
const first = 16, last = 93
const strike = Math.round(3.36 * fps) / fps

async function render(dir, file) {
  const stage = await makeStage(dir)
  const mist = atmosphere(dir)
  const canvas = createCanvas(width, height)
  const c = canvas.getContext('2d')
  const source = fs.openSync(path.join(dir, 'weather.rgb'), 'r')
  const output = fs.openSync(file, 'w')
  const rgb = Buffer.alloc(width * height * 3)
  try {
    for (let frame = first; frame < last; frame++) {
      const t = frame / fps
      // The sun preset seeks to 1.54 s. Move into the storm after it, pass
      // through the cloud and slow down at the interactive lightning strike.
      const delta = t - strike
      const clock = Math.max(0, 6.575 + delta * (1.24 - .72 * Math.min(0, delta)))
      const opacity = smooth(1.26, 2.19, t) * smooth(5.75, 4.52, t)
      if (opacity > 0) {
        stage(c, clock)
        mist(c, clock)
        rain(c, clock)
      }
      if (opacity < 1) {
        if (fs.readSync(source, rgb, 0, rgb.length, frame * rgb.length) !== rgb.length)
          throw new Error('Incomplete source plate at frame ' + frame)
        // Blend directly into the RGB buffer to avoid unnecessary canvas copies.
        if (opacity > 0) {
          const rgba = canvas.data()
          for (let k = 0, j = 0; k < rgb.length; k++, j++) {
            rgb[k] = Math.round(rgb[k] + opacity * (rgba[j] - rgb[k]))
            if (k % 3 === 2) j++
          }
        }
      } else {
        const rgba = canvas.data()
        for (let k = 0, j = 0; k < rgb.length; k += 3, j += 4) {
          rgb[k] = rgba[j]
          rgb[k + 1] = rgba[j + 1]
          rgb[k + 2] = rgba[j + 2]
        }
      }
      fs.writeFileSync(output, rgb)
    }
  } finally {
    fs.closeSync(source)
    fs.closeSync(output)
  }
}

async function main(dir, original, output) {
  if (path.resolve(original) === path.resolve(output)) throw new Error('Choose a separate output file.')
  const temp = fs.mkdtempSync(path.join(path.dirname(path.resolve(output)), 'weather-'))
  const clip = (...args) => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], {cwd: temp})
  try {
    const input = path.resolve(original)
    // Stream-copy the initial sunshine and all frames from 5.8125 s onward.
    clip('-i', input, '-frames:v', String(first), '-c:v', 'copy', '-an', 'sun.mp4')
    clip('-ss', String(last / fps), '-i', input, '-c:v', 'copy', '-an', 'rest.mp4')
    await render(dir, path.join(temp, 'front.rgb'))
    clip('-f', 'rawvideo', '-s', '1280x720', '-pixel_format', 'rgb24', '-framerate', String(fps),
      '-i', 'front.rgb', '-filter_threads', '1', '-c:v', 'libx264', '-threads', '1', '-preset', 'veryfast',
      '-crf', '16', '-g', String(fps), '-pix_fmt', 'yuv420p', '-an', 'front.mp4')
    // Explicit durations avoid a 0.5 ms timestamp jump when the intermediate
    // MP4 movie timescale rounds the middle clip to a whole millisecond.
    fs.writeFileSync(path.join(temp, 'list.txt'), [
      'file sun.mp4', 'duration ' + first / fps,
      'file front.mp4', 'duration ' + (last - first) / fps, 'file rest.mp4', ''
    ].join('\n'))
    clip('-f', 'concat', '-i', 'list.txt', '-c:v', 'copy', '-movflags', '+faststart', 'joined.mp4')
    const joined = path.join(temp, 'joined.mp4')
    const fields = 'stream=nb_frames,duration,avg_frame_rate,width,height'
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', fields, '-of', 'json', joined])).streams[0]
    if (+info.nb_frames !== 288 || +info.duration !== 18 || info.avg_frame_rate !== '16/1'
        || info.width !== width || info.height !== height) throw new Error('Unexpected stream timing or geometry.')
    fs.renameSync(joined, output)
  } finally {
    fs.rmSync(temp, {recursive:true, force:true})
  }
}
main(...process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1 })
