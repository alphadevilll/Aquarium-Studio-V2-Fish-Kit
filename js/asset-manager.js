/* Asset locations: project-local folders plus a remembered external folder (Chromium File System Access API). */
(function () {
  const A = window.AQ;
  const DB = 'aquarium-studio-assets', STORE = 'handles', KEY = 'external-root';
  const Manager = {
    handle: null, urls: new Map(), objectUrls: new Map(), status: 'Project folders',
    async db() { return new Promise((resolve, reject) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(STORE); q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error); }); },
    async saveHandle(handle) { const db = await this.db(); await new Promise((resolve, reject) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(handle, KEY); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); }); },
    async readHandle() { const db = await this.db(); return new Promise((resolve, reject) => { const q = db.transaction(STORE).objectStore(STORE).get(KEY); q.onsuccess = () => resolve(q.result || null); q.onerror = () => reject(q.error); }); },
    async permission(handle, ask) { let p = await handle.queryPermission({ mode: 'read' }); if (p !== 'granted' && ask) p = await handle.requestPermission({ mode: 'read' }); return p === 'granted'; },
    async chooseExternal() {
      if (!window.showDirectoryPicker) throw new Error('Folder access requires Chrome or Edge on localhost/HTTPS.');
      const h = await window.showDirectoryPicker({ id: 'aquarium-assets', mode: 'read' });
      if (!(await this.permission(h, true))) throw new Error('Read permission was not granted.');
      this.handle = h; await this.saveHandle(h); await this.scanExternal(false); return h.name;
    },
    async restoreExternal() { try { this.handle = await this.readHandle(); if (this.handle && await this.permission(this.handle, false)) await this.scanExternal(false); } catch (e) { console.warn('External asset folder needs permission again', e); } },
    async walk(dir, prefix, out) { for await (const [name, entry] of dir.entries()) { const rel = prefix ? prefix + '/' + name : name; if (entry.kind === 'directory') await this.walk(entry, rel, out); else if (/\.(glb|webp|json)$/i.test(name)) { try { const file = await entry.getFile(); Object.defineProperty(file, 'webkitRelativePath', { value: rel }); out.push(file); } catch (_) {} } } },
    clearUrls() { for (const u of this.urls.values()) URL.revokeObjectURL(u); this.urls.clear(); this.objectUrls.clear(); },
    async scanExternal(showToast = true) {
      if (!this.handle) throw new Error('Choose an external asset folder first.');
      if (!(await this.permission(this.handle, true))) throw new Error('Folder permission was not granted.');
      const files = []; await this.walk(this.handle, '', files); this.clearUrls();
      const fishFiles = files.filter(f => /\.glb$/i.test(f.name) && !/_(lo|head|cover|blind|fixed|lo3)\.glb$/i.test(f.name));
      const modelFiles = files.filter(f => /\.glb$/i.test(f.name) && !/_(lo|head|cover|blind|fixed|lo3)\.glb$/i.test(f.name));
      const kitNames = new Set((window.AQFishKit.FISH || []).map(sp => (sp.file + '.glb').toLowerCase()));
      const fishKitFiles = files.filter(f => kitNames.has(f.name.toLowerCase()));
      let fishResult = null;
      if (fishKitFiles.length) fishResult = await A.FishKit.importFishKitFolder(files, A.App.lib);
      const generic = modelFiles.filter(f => !kitNames.has(f.name.toLowerCase()));
      let imported = 0;
      if (generic.length) imported = A.App.lib.addFiles(generic);
      this.status = this.handle.name + ' (external)';
      if (showToast) A.App.toast('External scan: ' + (fishResult ? fishResult.found + ' Fish Kit species, ' : '') + imported + ' other models.');
      return { files: files.length, fish: fishResult ? fishResult.found : 0, models: imported };
    },
    async scanProject(showToast = true) {
      // Project-local assets are served by the local app server. Keep the original root folders working.
      const bases = ['./assets/fish/', './fish/']; let fishBase = null;
      for (const b of bases) { try { const r = await fetch(b + 'abeny.glb', { method: 'HEAD', cache: 'no-store' }); if (r.ok) { fishBase = b; break; } } catch (_) {} }
      if (fishBase) {
        const kit = window.AQFishKit, found = [];
        for (const sp of kit.FISH) { try { const r = await fetch(fishBase + sp.file + '.glb', { method: 'HEAD', cache: 'no-store' }); if (r.ok) found.push(sp); } catch (_) {} }
        A.FishKit.urlResolver = name => fishBase + name; A.FishKit.availableIds = new Set(found.map(x => x.id));
        for (const sp of found) if (!A.App.lib.fishItem(sp.id)) { const prof = A.fishProfile(sp.id); prof.len = sp.typicalCm || prof.len; A.App.lib.add({ key:'fk:'+sp.id, src:'m', cat:'fish', id:sp.id, label:sp.en || sp.id, tags:['fish kit'], thumb:'thumbnails/fishkit/' + sp.file + '.webp', thumbAlt:fishBase + sp.file + '_cover.webp', fishKit:true, prof, fishKitFile:sp.file }); }
        A.App.lib.onChange();
      }
      // Register the supplied Object Kit from the new folder when present; otherwise the adapter uses kit-objects/.
      const bundledObjects = ['r0','r1','r2','r3','k1','k2','k3','k4','k5','w1','w2','w3','sword','swordUp','vallis','rotala','ludwigia','hygro','crypt','anubias','fern','moss','hair','hc','montecarlo','coral_sand','river_sand'];
      for (const id of bundledObjects) { for (const base of ['./assets/objects/objects/', './kit-objects/objects/']) { try { const r = await fetch(base + id + '.glb', { method: 'HEAD', cache: 'no-store' }); if (r.ok) { this.objectUrls.set(id, base + id + '.glb'); break; } } catch (_) {} } }
      // Scan extra project-local GLBs under assets/plants, assets/props and assets/custom/*.
      try {
        const r = await fetch('/api/asset-library', { cache: 'no-store' });
        if (r.ok) {
          const manifest = await r.json();
          const kitFiles = new Set((window.AQFishKit.FISH || []).map(sp => sp.file.toLowerCase()));
          manifest.fish = (manifest.fish || []).filter(e => !kitFiles.has(e.id.toLowerCase()));
          manifest.props = (manifest.props || []).filter(e => !bundledObjects.includes(e.id));
          for (const folder of ['fish','plants','props']) manifest[folder] = (manifest[folder] || []).filter(e => !A.App.lib.get('m:' + folder + '/' + e.id));
          A.App.lib.addManifest(manifest); A.App.lib.onChange();
        }
      } catch (e) { console.warn('Project asset manifest scan failed', e); }
      this.status = 'Project folders';
      if (showToast) A.App.toast('Project asset folders scanned.');
      return { fish: A.FishKit.availableIds.size };
    },
    objectUrl(id) { return this.objectUrls.get(id) || null; },
    async init() { await this.scanProject(false); }
  };
  window.AQAssetManager = A.AssetManager = Manager;
})();
