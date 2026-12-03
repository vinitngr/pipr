// Simulate the "Use in workflow" → save → list flow at the data level,
// to verify whether the workflow makes it into IndexedDB and the registry.
import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";

import { getStorage } from "@/lib/storage";
import {
  getManifest,
  getUserWorkflows,
  getWorkflow,
  listManifests,
  registerUserWorkflows,
} from "@/lib/tools/registry";
import type { StoredWorkflow } from "@/lib/types";

const workflowId = "wf-untitled-workflow";

function makeWorkflow(): StoredWorkflow {
  return {
    id: workflowId,
    name: "Untitled workflow",
    desc: "",
    icon: "workflow",
    builtin: false,
    version: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    history: [],
    nodes: [
      {
        id: "n1",
        type: "io.input",
        x: 40,
        y: 80,
        params: { name: "input", label: "Input", valueType: "pdf" },
      },
      {
        id: "n2",
        type: "pdf.merge",
        x: 360,
        y: 60,
        params: {},
      },
      {
        id: "n3",
        type: "io.output",
        x: 700,
        y: 80,
        params: { name: "result", label: "Result" },
      },
    ],
    edges: [
      { id: "e1", from: "n1", fromPort: "value", to: "n2", toPort: "input" },
      { id: "e2", from: "n2", fromPort: "output", to: "n3", toPort: "value" },
    ],
  };
}

describe("Use-in-workflow save flow", () => {
  afterEach(async () => {
    const storage = getStorage();
    await storage.workflows.clear();
  });

  it("stores the workflow and surfaces it via the registry", async () => {
    const storage = getStorage();
    const wf = makeWorkflow();
    await storage.workflows.put(wf);

    const list = await storage.workflows.list();
    expect(list.find((w) => w.id === workflowId)).toBeDefined();

    // The UserWorkflowsList hook calls registerUserWorkflows after listing.
    registerUserWorkflows(list);

    expect(getUserWorkflows().map((w) => w.id)).toContain(workflowId);

    // The card uses id `wf:<bare id>` where the bare id is whatever was
    // stored. With the current code, the stored id is "wf-untitled-workflow"
    // (it carries the "wf:" prefix), so the card id is "wf:wf-untitled-workflow".
    const storedId = workflowId;
    const cardId = `wf:${storedId}`;
    const looked = getWorkflow(cardId);
    console.log(
      "debug",
      JSON.stringify({
        userWorkflowIds: getUserWorkflows().map((w) => w.id),
        manifestIds: listManifests().filter((m) => m.id.startsWith("wf:")).map((m) => m.id),
        cardId,
        lookedId: looked?.id,
      })
    );
    expect(looked).toBeDefined();
    expect(getManifest(cardId)).toBeDefined();
    expect(listManifests().map((m) => m.id)).toContain(cardId);
  });
});
