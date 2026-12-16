// SarkoCut v6 audit: export with cuts/transition/text/color/audio + hw detect + frame extract
const { execSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const { exportProject, detectHwEncoder } = require('../src/exporter');
const dir = __dirname;
execSync(`ffmpeg -y -v error -f lavfi -i testsrc2=size=1280x720:rate=30:duration=6 -f lavfi -i sine=frequency=440:duration=6 -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac ${dir}/audit1.mp4`);
execSync(`ffmpeg -y -v error -f lavfi -i smptebars=size=1280x720:rate=30:duration=4 -f lavfi -i sine=frequency=660:duration=4 -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac ${dir}/audit2.mp4`);
execSync(`ffmpeg -y -v error -f lavfi -i sine=frequency=880:duration=3 -c:a libmp3lame ${dir}/audit-bgm.mp3`);
const project = { bg:'#000000', tracks: {
  video: [
    { path: dir+'/audit1.mp4', duration:6, in:1, out:4, speed:1, filter:'vivid', temp:40,
      brightness:0.05, saturation:1.3, volume:0.9, fadeIn:0.3, denoise:true, hasAudio:true },
    { path: dir+'/audit2.mp4', duration:4, in:0, out:3, speed:1.5, filter:'warm',
      transition:'fade', transitionDur:0.5, volume:0.8, fadeOut:0.3, hasAudio:true } ],
  audio: [ { path: dir+'/audit-bgm.mp3', duration:3, in:0, out:3, start:0.5, volume:0.4, fadeIn:0.5 } ],
  overlay: [],
  text: [ { text:'SarkoCut Audit', start:0.5, duration:2, size:72, color:'#ffffff', bg:'#000000', x:50, y:85 } ] } };
(async () => {
  const hw = await detectHwEncoder('ffmpeg', 'h264');
  console.log('HW_ENCODER_DETECTED:', hw || 'none (CPU fallback)');
  const out = dir + '/audit-out.mp4';
  const r = await exportProject(project, out, { preset:'720p', codec:'h264', fps:30 }, 'ffmpeg');
  console.log('EXPORT_OK', JSON.stringify(r));
  console.log(execSync(`ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,codec_type,width,height,r_frame_rate -of default=noprint_wrappers=1 ${out}`).toString());
  // decode fully to prove playable, extract frame at 1.5s (text visible)
  execSync(`ffmpeg -y -v error -i ${out} -f null -`);
  console.log('FULL_DECODE_OK');
  execSync(`ffmpeg -y -v error -ss 1.5 -i ${out} -frames:v 1 ${dir}/audit-frame.jpg`);
  console.log('FRAME_OK', fs.statSync(dir+'/audit-frame.jpg').size);
  // audio-only export
  const r2 = await exportProject(project, dir+'/audit-out.mp3', { preset:'720p', audioOnly:true }, 'ffmpeg');
  console.log('MP3_EXPORT_OK', JSON.stringify(r2));
  // HEVC export (CPU x265 here)
  const r3 = await exportProject(project, dir+'/audit-hevc.mp4', { preset:'480p', codec:'hevc', fps:24 }, 'ffmpeg');
  console.log('HEVC_EXPORT_OK', JSON.stringify(r3),
    execSync(`ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height -of csv=p=0 ${dir}/audit-hevc.mp4`).toString().trim());
})().catch(e => { console.error('AUDIT_FAIL', e.message); process.exit(1); });
