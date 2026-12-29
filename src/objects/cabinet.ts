/** Equipment drawer: slides out for About, and the tool for the chosen skill leaves its slot. */
import type { Object3D } from 'three';
import { effect } from '@preact/signals';
import type { StageModule } from '../shared/contract';
import { drawerOpen, skillId } from '../shared/store';
import { route } from '../shared/router';
import { Follow } from './util';

const TRAVEL = 0.17, LIFT = 0.055, TILT = 0.5, SLOTS = 8;

export const cabinet: StageModule = (stage, content) => {
  const drawer = stage.node('dyn_drawer');
  const offs: (() => void)[] = [];
  const slide = new Follow(0, 0.75);
  if (drawer) {
    const z = drawer.position.z;
    const set = () => { drawer.position.z = z + slide.x * TRAVEL; };
    offs.push(effect(() => { slide.target = drawerOpen.value && route.value.page === 'about' ? 1 : 0; }));
    slide.jump(); set();
    offs.push(stage.onFrame((dt) => { if (slide.step(dt)) set(); }));
  }
  const tools: { node: Object3D; y: number; rx: number; lift: Follow }[] = [];
  for (let i = 0; i < SLOTS; i++) {
    const node = stage.node(`dyn_tool_${i}`);
    if (!node) continue;
    tools.push({ node, y: node.position.y, rx: node.rotation.x, lift: new Follow(0, 0.5) });
    const skill = content.skills[i];
    if (skill) offs.push(stage.pickable({
      object: node, label: skill.name, at: 'about',
      onActivate: () => { skillId.value = skillId.peek() === skill.id ? null : skill.id; },
    }));
  }
  if (tools.length) {
    offs.push(effect(() => {
      const i = route.value.page === 'about' ? content.skills.findIndex((s) => s.id === skillId.value) : -1;
      for (const t of tools) t.lift.target = t.node.name === `dyn_tool_${i}` ? 1 : 0;
    }));
    offs.push(stage.onFrame((dt) => {
      for (const t of tools) {
        if (!t.lift.step(dt)) continue;
        t.node.position.y = t.y + t.lift.x * LIFT;
        t.node.rotation.x = t.rx + t.lift.x * TILT;
      }
    }));
  }
  return () => { for (const f of offs) f(); };
};
