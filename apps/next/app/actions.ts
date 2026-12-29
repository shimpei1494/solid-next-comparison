"use server";

import type { Net } from "@board/shared";
import { addQuestion, addVote, startCrowd } from "@board/shared/server";

export async function vote(id: string, net: Net) {
  return addVote(id, net);
}

export async function post(id: string, text: string, net: Net) {
  return addQuestion(id, text, net);
}

export async function crowd() {
  await startCrowd();
}
