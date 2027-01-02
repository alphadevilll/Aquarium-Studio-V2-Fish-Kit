/* Fish Kit bridge: adapts FishActor's metre-based animation to Aquarium Studio's centimetre-based Sim. */
(function () {
  const A = window.AQ;
  const Runtime = {
    ready: false, factory: {}, ids: ['abeny'], availableIds: new Set(['abeny']), importedUrls: new Map(), importedCount: 0, loadedIds: new Set(), loading: new Map(), actors: new Set(), orientations: {}, urlResolver: name => './fish/' + name,
    async init() {
      const kit = window.AQFishKit;
      if (!kit) throw new Error('Fish Kit module has not been imported');
      // Keep the extra transparent-fin pass disabled by default: it doubles draw calls.
      kit.FishActor.softFins = false;
      // Preserve the legacy root /fish folder, while also supporting the new project assets/fish folder.
      const candidates = ['./assets/fish/', './fish/'];
      let chosen = './fish/';
      for (const base of candidates) {
        try { const r = await fetch(base + 'abeny.glb', { method: 'HEAD', cache: 'no-store' }); if (r.ok) { chosen = base; break; } } catch (_) {}
      }
      this.urlResolver = name => chosen + name;
      try { this.orientations = JSON.parse(localStorage.getItem('aq.fishkit.orientation') || '{}') || {}; } catch (_) { this.orientations = {}; }
      const found = [];
      for (const sp of kit.FISH) { try { const r = await fetch(chosen + sp.file + '.glb', { method: 'HEAD', cache: 'no-store' }); if (r.ok) found.push(sp); } catch (_) {} }
      this.availableIds = new Set(found.map(sp => sp.id));
      if (!this.availableIds.size) this.availableIds.add('abeny');
      const initial = this.availableIds.has('abeny') ? ['abeny'] : [this.availableIds.values().next().value];
      await kit.loadFish(this.urlResolver, initial);
      initial.forEach(id => this.loadedIds.add(id));
      this.ids = initial;
      this.ready = true;
    },
    async create(id, lengthCm) {
      if (!this.ready) throw new Error('Fish Kit is not ready');
      let actor;
      if (this.factory[id]) actor = await this.factory[id](lengthCm);   /* shrimp and squid bring their own bodies (maker.js) */
      else {
        if (!this.availableIds.has(id)) throw new Error('Fish model files for ' + id + ' were not found in the selected asset locations.');
        if (!this.loadedIds.has(id)) {
          if (!this.loading.has(id)) this.loading.set(id, window.AQFishKit.loadFish(this.urlResolver, [id]).then(() => { this.loadedIds.add(id); }).finally(() => this.loading.delete(id)));
          await this.loading.get(id);
        }
        actor = window.AQFishKit.createFish(id, lengthCm);
      }
      actor._aqSpeciesId = id;
      actor._aqBuiltLength = Math.max(actor.length, 0.001);
      actor._aqPosition = new THREE.Vector3(); actor._aqTargetPosition = new THREE.Vector3();
      actor._aqDrive = { speed: 0, turnRate: 0 };
      actor._aqLastLength = Math.max(0.01, actor.length);
      actor._aqLastMotion = 'swim';
      actor._aqLastPectAuto = false;
      actor._aqYaw = 0; actor._aqTurnRate = 0; actor._aqHasPose = false; actor._aqAnimAcc = 0; actor._aqAnimStep = 1 / 60; actor._aqUpdatePhase = 0;
      actor.object.scale.setScalar(100); // Fish Kit metres -> Aquarium Studio centimetres.
      this.applyOrientation(actor, this.orientations[id]);
      actor.setDetail('auto');
      actor.pectAuto = false;
      actor.setMotion('swim');
      this.actors.add(actor);
      return actor;
    },
    update(actor, agent, dt, settings, alpha = 1) {
      // Smooth the simulation heading before it drives the procedural body. Raw boids headings
      // can change sharply from frame to frame; differentiating them directly creates visible snaps.
      const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
      // Match the app's capped fixed-step simulation budget (up to five 60 Hz steps).
      const safeDt = Math.max(0, Math.min(dt, 5 / 60));
      const prev = agent._prevPose || agent;
      const blend = THREE.MathUtils.clamp(alpha, 0, 1);
      const px = THREE.MathUtils.lerp(prev.x, agent.x, blend);
      const py = THREE.MathUtils.lerp(prev.y, agent.y, blend);
      const pz = THREE.MathUtils.lerp(prev.z, agent.z, blend);
      const simYaw = wrap(prev.yaw + wrap(agent.yaw - prev.yaw) * blend) + (agent.fixYaw || 0);
      const rawYaw = simYaw;
      if (!actor._aqHasPose) {
        actor._aqYaw = rawYaw; actor._aqPosition.set(px, py, pz);
        actor._aqHasPose = true;
      }
      const yawError = wrap(rawYaw - actor._aqYaw);
      const yawAlpha = 1 - Math.exp(-safeDt / 0.08);
      const previousYaw = actor._aqYaw;
      actor._aqYaw = wrap(actor._aqYaw + yawError * yawAlpha);
      const wantedTurnRate = safeDt > 1e-5 ? THREE.MathUtils.clamp(wrap(actor._aqYaw - previousYaw) / safeDt, -3.2, 3.2) : 0;
      actor._aqTurnRate += (wantedTurnRate - actor._aqTurnRate) * (1 - Math.exp(-safeDt / 0.12));
      actor.yaw = actor._aqYaw; // Sim owns the path; FishActor owns the body/fins.
      // Reuse the drive object; allocating one object per fish on every render frame
      // creates avoidable garbage-collection pressure.
      // Tail-beat rate follows speed; ease it and soft-cap it so sprints never look mechanical.
      const lenCm = Math.max(1, agent.len), bls = Math.max(0, agent.speed) / lenCm;
      const soft = bls < 1 ? bls : Math.min(1.7, 1 + (bls - 1) * .25);
      const wantAnim = soft * THREE.MathUtils.clamp(Math.pow(25 / lenCm, .3), .65, 1) * lenCm / 100 * (actor._aqBeat || 1);
      actor._aqSpd = actor._aqSpd === undefined ? wantAnim : actor._aqSpd + (wantAnim - actor._aqSpd) * (1 - Math.exp(-safeDt * 2.5));
      actor._aqDrive.speed = actor._aqSpd;
      actor._aqDrive.turnRate = actor._aqTurnRate;
      actor.drive = actor._aqDrive;
      // Update geometry scale only when the user actually changes fish length.
      const nextLength = Math.max(0.01, agent.len / 100);
      if (Math.abs(nextLength - actor._aqLastLength) > 1e-5) {
        actor.length = nextLength;
        actor._aqLastLength = nextLength;
        actor.object.scale.setScalar(100 * (actor.length / actor._aqBuiltLength));
      }
      // Enhanced pectoral-fin pass is opt-in for small groups; cap it automatically for large schools.
      const wantPectAuto = settings.fishKitPectAuto === true && this.actors.size <= 24;
      if (wantPectAuto !== actor._aqLastPectAuto) {
        actor.pectAuto = wantPectAuto;
        actor._aqLastPectAuto = wantPectAuto;
      }
      // Ease position by a few frames to hide solver/refresh jitter without adding a visible long lag.
      actor._aqTargetPosition.set(px, py, pz);
      actor._aqPosition.copy(actor._aqTargetPosition);
      actor.object.position.copy(actor._aqPosition);
      const forced = agent.anim && agent.anim !== 'auto' ? agent.anim : (settings.fishKitMotion && settings.fishKitMotion !== 'auto' ? settings.fishKitMotion : null);
      const still = actor._aqLastMotion === 'hover' ? agent.speed < lenCm * .3 : agent.speed < lenCm * .1;
      const wantedMotion = forced || (agent.state === 'rest' || still ? 'hover' : 'swim');
      if (wantedMotion !== actor._aqLastMotion) {
        actor.setMotion(wantedMotion);
        actor._aqLastMotion = wantedMotion;
      }
      // Keep every detailed fish on the same 60 Hz animation clock. The previous
      // distance-based 30 Hz branch made distant fish visibly step at half cadence.
      actor._aqAnimAcc = Math.min(actor._aqAnimAcc + safeDt, 5 / 60);
      let animSteps = 0;
      while (actor._aqAnimAcc >= 1 / 60 && animSteps < 5) {
        actor.update(1 / 60);
        actor._aqAnimAcc -= 1 / 60;
        animSteps++;
      }
      if (animSteps === 0) {
        // Keep externally controlled yaw exact even on render frames with no animation tick.
        actor.yaw = actor._aqYaw;
      }
      this.attitude(actor, agent, safeDt);
    },
    /* nose up/down and rolls: applied about the fish's own axes on top of the model's orientation fix */
    attitude(actor, agent, dt) {
      const k = 1 - Math.exp(-dt * 7), wrapR = a => Math.atan2(Math.sin(a), Math.cos(a));
      const pitch = THREE.MathUtils.clamp(agent.pitch || 0, -1.2, 1.2) * .85;
      const roll = agent.xRollOn || agent.xPilot || agent.xChew > 0 ? agent.roll || 0 : 0;
      actor._aqPitch = (actor._aqPitch || 0) + (pitch - (actor._aqPitch || 0)) * k;
      actor._aqRoll = (actor._aqRoll || 0) + wrapR(roll - (actor._aqRoll || 0)) * k;
      const cy = actor.object.userData.cy || 0, head = actor._aqYaw + cy, tq = this._tq || (this._tq = new THREE.Quaternion()), ax = this._ax || (this._ax = new THREE.Vector3());
      const spin = actor._aqRoll + (agent.xSpin || 0);
      const out = this._oq || (this._oq = new THREE.Quaternion());
      out.setFromAxisAngle(ax.set(0, 1, 0), head);
      out.multiply(tq.setFromAxisAngle(ax.set(1, 0, 0), -actor._aqPitch));
      out.multiply(tq.setFromAxisAngle(ax.set(0, 0, 1), spin));
      out.multiply(tq.setFromAxisAngle(ax.set(0, 1, 0), -head));
      const cfg = actor.object.userData.cfgQ; if (cfg) out.multiply(cfg);
      actor.object.quaternion.copy(out);
    },
    setTint(actor, hex) {
      if (!actor) return;
      if (!actor._aqTintMaterials) {
        actor._aqTintMaterials = [];
        actor.mesh.root.traverse(o => {
          if (!o.isMesh) return;
          for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
            if (m && m.color) actor._aqTintMaterials.push({ material: m, base: m.color.clone() });
          }
        });
      }
      const tint = new THREE.Color(hex || '#ffffff');
      for (const q of actor._aqTintMaterials) q.material.color.copy(q.base).multiply(tint);
    },
    applyOrientation(actor, cfg) {
      const c = cfg || {};
      actor.object.rotation.order = 'YXZ';
      const e = new THREE.Euler(0, c.yaw || 0, c.upright ? Math.PI : 0, 'YXZ');
      actor.object.userData.cy = c.yaw || 0;
      actor.object.userData.cfgQ = new THREE.Quaternion().setFromEuler(e);
      actor.object.quaternion.copy(actor.object.userData.cfgQ);
    },
    setOrientation(id, key, value) {
      const c = this.orientations[id] || (this.orientations[id] = { yaw: 0, upright: false });
      if (key === 'yaw') c.yaw = value;
      else if (key === 'upright') c.upright = !!value;
      else if (key === 'reset') { c.yaw = 0; c.upright = false; }
      try { localStorage.setItem('aq.fishkit.orientation', JSON.stringify(this.orientations)); } catch (_) {}
      for (const actor of this.actors) if (actor._aqSpeciesId === id) this.applyOrientation(actor, c);
      return c;
    },
    toggleUpright(id) {
      const c = this.orientations[id] || (this.orientations[id] = { yaw: 0, upright: false });
      return this.setOrientation(id, 'upright', !c.upright);
    },
    registerObjectKit(lib) {
      const entries = [
        ['r0','Large basalt','rocks'],['r1','Flat slab','rocks'],['r2','Round boulder','rocks'],['r3','Angular block','rocks'],
        ['k1','Fuzan stone 1','rocks'],['k2','Fuzan stone 2','rocks'],['k3','Fuzan stone 3','rocks'],['k4','Fuzan stone 4','rocks'],['k5','Fuzan stone 5','rocks'],
        ['w1','Branch driftwood','wood'],['w2','Thick driftwood Y','wood'],['w3','Thick driftwood S','wood'],
        ['sword','Amazon sword','plants'],['swordUp','Amazon sword upright','plants'],['vallis','Vallisneria','plants'],['rotala','Rotala','plants'],['ludwigia','Ludwigia rubin','plants'],['hygro','Hygrophila','plants'],['crypt','Cryptocoryne','plants'],['anubias','Anubias nana','plants'],['fern','Java fern','plants'],['moss','Java moss','plants'],['hair','Dwarf hairgrass','plants'],['hc','Dwarf baby tears','plants'],['montecarlo','Monte Carlo','plants'],
        ['coral_sand','Coral sand','props'],['river_sand','River sand','props']
      ];
      let added = 0;
      for (const [id,label,cat] of entries) {
        if (lib.get('ok:' + id)) continue;
        const it = lib.add({ key:'ok:' + id, src:'m', cat, id, folder:'objects', label,
          entry:{ url:(window.AQAssetManager && window.AQAssetManager.objectUrl(id)) || ('assets/objects/objects/' + id + '.glb'), orient:'auto', clips:{} }, thumb:null });
        it.prof = cat === 'plants' ? A.plantProfile(id) : A.propProfile(id);
        added++;
      }
      return added;
    },
    async importFishKitFolder(files, lib) {
      const byName = new Map();
      for (const file of files || []) {
        const name = file.name.toLowerCase();
        if (/\.(glb|webp)$/i.test(name)) {
          const url = URL.createObjectURL(file);
          byName.set(name, url);
          this.importedUrls.set(name, url);
        }
      }
      const kit = window.AQFishKit;
      this.urlResolver = name => byName.get(String(name).toLowerCase()) || ('./fish/' + name);
      const available = kit.FISH.filter(sp => byName.has((sp.file + '.glb').toLowerCase()));
      if (!available.length) throw new Error('No Fish Kit main .glb files were found in that folder. Select the fish/ folder containing files such as abeny.glb.');
      const ids = available.map(sp => sp.id);
      this.availableIds = new Set([...(this.availableIds || []), ...ids]);
      // Register the catalogue only. Each species is decoded and uploaded to the GPU only when first stocked.
      let added = 0;
      for (const sp of available) {
        if (lib.fishItem(sp.id)) continue;
        const prof = A.fishProfile(sp.id);
        prof.len = sp.typicalCm || prof.len;
        prof.cruise = Math.max(.2, prof.cruise || .8);
        const cover = byName.get((sp.file + '_cover.webp').toLowerCase());
        const item = lib.add({ key: 'fk:' + sp.id, src: 'm', cat: 'fish', id: sp.id,
          label: sp.en || sp.id, tags: ['fish kit', 'custom fish'], thumb: cover || '', fishKit: true, prof,
          fishKitFile: sp.file });
        added++;
      }
      this.importedCount += added;
      lib.onChange();
      return { found: available.length, added, ids };
    },
    dispose(actor) { if (actor) this.actors.delete(actor); if (actor && actor.dispose) actor.dispose(); }
  };
  A.FishKit = Runtime;
})();
