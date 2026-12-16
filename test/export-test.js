const { execSync } = require('child_process'); const fs=require('fs');
const { exportProject } = require('../src/exporter');
execSync(`ffmpeg -y -f lavfi -i testsrc2=size=1280x720:rate=30:duration=3 -f lavfi -i sine=frequency=440:duration=3 -shortest -c:v libx264 -c:a aac test/sample1.mp4`,{stdio:'ignore'});
execSync(`ffmpeg -y -f lavfi -i smptebars=size=1280x720:rate=30:duration=3 -f lavfi -i sine=frequency=660:duration=3 -shortest -c:v libx264 -c:a aac test/sample2.mp4`,{stdio:'ignore'});
const project={tracks:{video:[
 {path:__dirname+'/sample1.mp4',duration:3,in:0,out:3,speed:1,filter:'vivid',volume:1,hasAudio:true},
 {path:__dirname+'/sample2.mp4',duration:3,in:0.5,out:3,speed:1.5,filter:'warm',transition:'fade',volume:0.8,hasAudio:true}],
 audio:[],text:[{text:'SarkoCut Test',start:0.5,duration:2,size:64,color:'white',position:'bottom'}]}};
exportProject(project,__dirname+'/export-out.mp4','1080p','ffmpeg',p=>process.stdout.write(p+'% '))
 .then(r=>{console.log('\nEXPORT OK',r);console.log(execSync(`ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height -of default=noprint_wrappers=1 test/export-out.mp4`).toString())})
 .catch(e=>{console.error(e);process.exit(1)});
