import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../docs/game/three.module.min.js';
import {SoftwareRenderer} from '../docs/game/software.js';

test('簡易描画でカメラが広い足場の上に寄っても、手前の芝生まで描画される',()=>{
  const context={
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
    putImageData(){}
  };
  const renderer=new SoftwareRenderer({getContext:()=>context});
  renderer.setSize(120,80);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1.5,.055,200);
  scene.background=new T.Color('#00aaff');
  const floor=new T.Mesh(new T.PlaneGeometry(18,22),new T.MeshBasicMaterial({color:0x00ff00}));
  floor.rotation.x=-Math.PI/2;
  scene.add(floor);
  camera.position.set(0,1.6,3.7);
  camera.lookAt(0,1,0);
  for(const angle of [0,.52,Math.PI]){
    floor.rotation.order='YXZ';floor.rotation.y=angle;
    renderer.render(scene,camera);
    for(let y=50;y<80;y++)for(let x=0;x<120;x++){
      assert.equal(renderer.pixels[y*120+x],0xff00ff00);
    }
    assert.notEqual(renderer.pixels[0],0xff00ff00);
  }
});
