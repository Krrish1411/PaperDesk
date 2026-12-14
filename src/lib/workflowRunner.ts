export interface WorkflowStepDef {
  label: string;
  toolId: string;
}

export interface WorkflowDef {
  id?: string;
  title: string;
  subtitle: string;
  tileBg: string;
  steps: WorkflowStepDef[];
}

export interface WorkflowRunState {
  workflow: WorkflowDef;
  stepIndex: number;
  initialFile: File | null;
  currentInput: File | null;
  stepOutputs: Array<File | null>;
  status: 'running' | 'review' | 'completed';
}

export function startWorkflowRun(workflow: WorkflowDef, initialFile: File | null): WorkflowRunState {
  return {
    workflow,
    stepIndex: 0,
    initialFile,
    currentInput: initialFile,
    stepOutputs: Array.from({ length: workflow.steps.length }, () => null),
    status: 'running',
  };
}

export function recordWorkflowStepOutput(state: WorkflowRunState, outputFile: File): WorkflowRunState {
  const nextOutputs = [...state.stepOutputs];
  nextOutputs[state.stepIndex] = outputFile;
  return {
    ...state,
    stepOutputs: nextOutputs,
    status: 'review',
  };
}

export function advanceWorkflowStep(state: WorkflowRunState): WorkflowRunState {
  const stepOut = state.stepOutputs[state.stepIndex];
  const nextIdx = state.stepIndex + 1;
  if (nextIdx >= state.workflow.steps.length) {
    return { ...state, status: 'completed' };
  }
  return {
    ...state,
    stepIndex: nextIdx,
    currentInput: stepOut ?? state.currentInput,
    status: 'running',
  };
}

export function retryWorkflowStep(state: WorkflowRunState): WorkflowRunState {
  const nextOutputs = [...state.stepOutputs];
  nextOutputs[state.stepIndex] = null;
  return {
    ...state,
    stepOutputs: nextOutputs,
    status: 'running',
  };
}

export function goBackWorkflowStep(state: WorkflowRunState): WorkflowRunState {
  if (state.stepIndex <= 0) return state;
  const prevIdx = state.stepIndex - 1;
  const prevInput = prevIdx === 0 ? state.initialFile : state.stepOutputs[prevIdx - 1] ?? state.initialFile;
  return {
    ...state,
    stepIndex: prevIdx,
    currentInput: prevInput,
    status: 'running',
  };
}

/**
 * Pure chain executor used by automated tests (and batch runners) to verify
 * that each step's output is passed directly as the next step's input.
 */
export async function executeWorkflowChain(
  workflow: WorkflowDef,
  initialFile: File,
  runStep: (step: WorkflowStepDef, input: File, stepIndex: number) => Promise<File> | File,
): Promise<{ finalFile: File; trace: Array<{ toolId: string; inputName: string; outputName: string }> }> {
  let state = startWorkflowRun(workflow, initialFile);
  const trace: Array<{ toolId: string; inputName: string; outputName: string }> = [];

  for (let i = 0; i < workflow.steps.length; i++) {
    const step = workflow.steps[i];
    const input = state.currentInput!;
    const out = await runStep(step, input, i);
    trace.push({ toolId: step.toolId, inputName: input.name, outputName: out.name });
    state = recordWorkflowStepOutput(state, out);
    state = advanceWorkflowStep(state);
  }

  return {
    finalFile: state.stepOutputs[workflow.steps.length - 1]!,
    trace,
  };
}
