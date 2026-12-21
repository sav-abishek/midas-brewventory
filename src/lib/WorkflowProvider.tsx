'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getMaterial } from './data';
import type { Material, MaterialInputs } from './domain';
import { useStudio } from './StudioProvider';
import { caseKey, currentProgress, decodeWorkflow, effectiveMaterial, encodeWorkflow, freezeWorkflow, transitionWorkflow, WORKFLOW_STORAGE_KEY, type CaseProgress, type WorkflowCommand, type WorkflowStore } from './workflow';

export type { CaseProgress } from './workflow';

interface WorkflowContextValue {
  inputs: Readonly<Record<string, MaterialInputs>>;
  persistence: 'session' | 'memory';
  persistenceMessage: string | null;
  effectiveMaterial: (material: Material) => Material;
  getProgress: (id: string) => CaseProgress;
  updateInputs: (id: string, inputs: Partial<MaterialInputs>) => void;
  prepare: (material: Material) => void;
  approve: (material: Material) => void;
  decline: (material: Material, reason: string) => void;
  execute: (material: Material) => void;
  checkResult: (material: Material) => void;
  revise: (id: string) => void;
  reset: (id: string) => void;
  restartDemo: () => void;
}

const Context = createContext<WorkflowContextValue | null>(null);

export function WorkflowProvider({ children }: { children: ReactNode }) {
  const { zone } = useStudio();
  const [store, setStore] = useState<WorkflowStore>({});
  const [loaded, setLoaded] = useState(false);
  const [persistence, setPersistence] = useState<'session' | 'memory'>('session');
  const [persistenceMessage, setPersistenceMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // Browser storage is imported after hydration; the server and first client
    // render both use an empty draft, so a saved review cannot mismatch markup.
    queueMicrotask(() => {
      if (!active) return;
      try { setStore(decodeWorkflow(window.sessionStorage.getItem(WORKFLOW_STORAGE_KEY), getMaterial)); }
      catch {
        setPersistence('memory');
        setPersistenceMessage('This tab could not restore its saved review. New changes will stay in memory.');
      }
      setLoaded(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!loaded || persistence === 'memory') return;
    let active = true;
    try { window.sessionStorage.setItem(WORKFLOW_STORAGE_KEY, encodeWorkflow(store)); }
    catch {
      queueMicrotask(() => {
        if (!active) return;
        setPersistence('memory');
        setPersistenceMessage('Review changes remain available in this page. Reloading may lose them because tab storage is unavailable.');
      });
    }
    return () => { active = false; };
  }, [store, loaded, persistence]);

  function update(id: string, command: WorkflowCommand) {
    const material = getMaterial(id, zone);
    if (!material || !loaded) return;
    const at = new Date().toISOString(), key = caseKey(zone, id);
    setStore((latest) => freezeWorkflow({ ...latest, [key]: transitionWorkflow(latest[key], material, zone, command, at) }));
  }

  const inputs: Record<string, MaterialInputs> = {};
  for (const [key, progress] of Object.entries(store)) if (key.startsWith(`${zone}:`)) inputs[key.slice(3)] = progress.inputs;

  const value: WorkflowContextValue = {
    inputs: Object.freeze(inputs), persistence, persistenceMessage,
    effectiveMaterial: (material) => effectiveMaterial(getMaterial(material.id, zone) ?? material, store[caseKey(zone, material.id)]?.inputs),
    getProgress: (id) => {
      const material = getMaterial(id, zone);
      if (!material) throw new Error('Unknown material case.');
      return freezeWorkflow(currentProgress(store[caseKey(zone, id)], material, zone));
    },
    updateInputs: (id, next) => update(id, { type: 'inputs', inputs: next }),
    prepare: (material) => update(material.id, { type: 'prepare' }),
    approve: (material) => update(material.id, { type: 'approve' }),
    decline: (material, reason) => update(material.id, { type: 'decline', reason }),
    execute: (material) => update(material.id, { type: 'execute' }),
    checkResult: (material) => update(material.id, { type: 'check' }),
    revise: (id) => update(id, { type: 'revise' }),
    reset: (id) => update(id, { type: 'reset' }),
    restartDemo: () => {
      const material = getMaterial('motor-15kw', 'EU');
      if (!material || !loaded) return;
      const at = new Date().toISOString(), key = caseKey('EU', material.id);
      // Restart only the named presentation example, not the user's other cases.
      setStore(latest => freezeWorkflow({ ...latest, [key]: transitionWorkflow(latest[key], material, 'EU', { type: 'reset' }, at) }));
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useWorkflow(): WorkflowContextValue {
  const context = useContext(Context);
  if (!context) throw new Error('WorkflowProvider required inside StudioProvider.');
  return context;
}
