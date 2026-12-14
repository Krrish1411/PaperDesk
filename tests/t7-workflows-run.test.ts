import { describe, expect, it } from 'vitest';
import { WORKFLOWS } from '../src/components/WorkflowsPage';
import { ALL_TOOLS } from '../src/tools/registry';
import {
  advanceWorkflowStep,
  executeWorkflowChain,
  goBackWorkflowStep,
  recordWorkflowStepOutput,
  retryWorkflowStep,
  startWorkflowRun,
} from '../src/lib/workflowRunner';

describe('T7: Workflows pass each step output to the next across every built-in workflow', () => {
  it('verifies all built-in workflows resolve every step tool and chain output -> next input', async () => {
    expect(WORKFLOWS.length).toBeGreaterThanOrEqual(8);

    for (const wf of WORKFLOWS) {
      for (const step of wf.steps) {
        expect(ALL_TOOLS.some((t) => t.id === step.toolId)).toBe(true);
      }

      const initial = new File(['seed'], 'start-input.bin', { type: 'application/octet-stream' });
      const { finalFile, trace } = await executeWorkflowChain(wf, initial, async (step, input, idx) => {
        return new File([`out-${idx}`], `step-${idx + 1}-${step.toolId}.out`, { type: 'application/octet-stream' });
      });

      expect(trace).toHaveLength(wf.steps.length);
      expect(trace[0].inputName).toBe('start-input.bin');
      for (let i = 1; i < trace.length; i++) {
        expect(trace[i].inputName).toBe(trace[i - 1].outputName);
      }
      expect(finalFile.name).toBe(trace[trace.length - 1].outputName);
    }
  });

  it('supports review, retry, and back transitions cleanly', () => {
    const wf = WORKFLOWS[1];
    const startFile = new File(['pdf'], 'appendix.pdf', { type: 'application/pdf' });
    let state = startWorkflowRun(wf, startFile);

    expect(state.stepIndex).toBe(0);
    expect(state.currentInput?.name).toBe('appendix.pdf');

    const step1Out = new File(['merged'], 'merged.pdf', { type: 'application/pdf' });
    state = recordWorkflowStepOutput(state, step1Out);
    expect(state.status).toBe('review');

    state = advanceWorkflowStep(state);
    expect(state.stepIndex).toBe(1);
    expect(state.currentInput?.name).toBe('merged.pdf');

    const step2Out = new File(['signed'], 'signed.pdf', { type: 'application/pdf' });
    state = recordWorkflowStepOutput(state, step2Out);
    state = retryWorkflowStep(state);
    expect(state.stepIndex).toBe(1);
    expect(state.stepOutputs[1]).toBeNull();
    expect(state.status).toBe('running');

    state = goBackWorkflowStep(state);
    expect(state.stepIndex).toBe(0);
    expect(state.currentInput?.name).toBe('appendix.pdf');
  });
});
