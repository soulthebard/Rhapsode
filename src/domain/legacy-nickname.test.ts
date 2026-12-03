/**
 * One alias collection per singer. A nickname saved by an earlier build joins the aliases when it is read, without losing
 * information, and is kept for the manager to resolve when folding it would be a cross-singer conflict.
 */
import { describe, expect, test } from "vitest";
import { changeDirectory, displayName } from "./directory";
import { foldLegacyNicknames } from "./legacy-nickname";
import { searchDirectory } from "./identity";
import { emptySnapshot } from "./model";
import type { Singer, Snapshot } from "./model";

const singer = (id: string, rest: Partial<Singer> = {}): Singer => ({ id, username: id, ...rest });
const only = (directory: readonly Singer[], id: string) => directory.find((record) => record.id === id) as Singer;

describe("folding a legacy nickname into the aliases", () => {
  test("a directory with no nickname is returned as it is", () => {
    const directory = [singer("alpha", { aliases: ["Al"], displayAlias: "Al" }), singer("beta")];
    expect(foldLegacyNicknames(directory)).toBe(directory);
  });

  test("the nickname becomes the last alias in its own capitalization, and nothing about the preferred name changes", () => {
    const folded = foldLegacyNicknames([
      singer("alpha", { nickname: "Captain Pancakes" }),
      singer("beta", { aliases: ["Bee", "bumble"], displayAlias: "bumble", nickname: "McKenzie_K" }),
      // An earlier build with aliases and the username preferred.
      singer("gamma", { aliases: ["gam"], nickname: "Gamma Ray" }),
    ]);
    expect(only(folded, "alpha")).toEqual({ id: "alpha", username: "alpha", aliases: ["Captain Pancakes"] });
    expect(only(folded, "beta")).toEqual({ id: "beta", username: "beta", aliases: ["Bee", "bumble", "McKenzie_K"], displayAlias: "bumble" });
    expect(only(folded, "gamma")).toEqual({ id: "gamma", username: "gamma", aliases: ["gam", "Gamma Ray"] });
    // No selection is made for anyone: a singer showing the username still does.
    expect(folded.map(displayName)).toEqual(["alpha", "bumble", "gamma"]);
    expect(folded.some((record) => "nickname" in record)).toBe(false);
  });

  test("it is deduplicated ignoring capitalization, keeping whichever capitalization exists", () => {
    const folded = foldLegacyNicknames([
      // Saved in lower case by an earlier build, typed with capitals as the nickname: the capitals win, in place, and the
      // preferred name follows.
      singer("alpha", { aliases: ["captain pancakes", "cap"], displayAlias: "captain pancakes", nickname: "Captain Pancakes" }),
      // Both have capitals, and differ: the alias already saved stays.
      singer("beta", { aliases: ["Big Bee"], nickname: "BIG BEE" }),
      // The same text: nothing to add.
      singer("gamma", { aliases: ["Gam"], nickname: "Gam" }),
      // The username itself, exactly: nothing to add. Another capitalization of it is kept, as an alias already could be.
      singer("delta", { nickname: "delta" }),
      singer("echo_one", { nickname: "Echo_One" }),
    ]);
    expect(only(folded, "alpha")).toEqual({ id: "alpha", username: "alpha", aliases: ["Captain Pancakes", "cap"], displayAlias: "Captain Pancakes" });
    expect(only(folded, "beta").aliases).toEqual(["Big Bee"]);
    expect(only(folded, "gamma").aliases).toEqual(["Gam"]);
    expect(only(folded, "delta")).toEqual({ id: "delta", username: "delta" });
    expect(only(folded, "echo_one").aliases).toEqual(["Echo_One"]);
  });

  test("it never decides a cross-singer conflict: the nickname stays a nickname, for the manager to resolve", () => {
    const folded = foldLegacyNicknames([
      singer("alpha", { nickname: "beta" }),                       // another singer's username
      singer("beta"),
      singer("gamma", { nickname: "SHARED NAME" }),                // another singer's alias, in another capitalization
      singer("delta", { aliases: ["Shared Name"] }),
      singer("echo", { nickname: "Sam" }), singer("fox", { nickname: "sam" }),   // the same nickname on two singers
      singer("golf", { nickname: "Fine, Really" }),               // not a valid alias: it holds a comma
      singer("hotel", { nickname: "X" }),                         // too short to be an alias
      singer("india", { nickname: "Unique Name" }),               // no conflict: folded
    ]);
    for (const id of ["alpha", "gamma", "echo", "fox", "golf", "hotel"]) expect(only(folded, id).nickname, id).toBeDefined();
    expect(only(folded, "alpha")).toEqual({ id: "alpha", username: "alpha", nickname: "beta" });
    expect(only(folded, "gamma")).toEqual({ id: "gamma", username: "gamma", nickname: "SHARED NAME" });
    expect(only(folded, "delta").aliases).toEqual(["Shared Name"]);
    expect(only(folded, "india")).toEqual({ id: "india", username: "india", aliases: ["Unique Name"] });
    // Nothing was lost: each singer still holds every name it had.
    expect(foldLegacyNicknames(folded)).toEqual(folded);
  });

  test("folding twice changes nothing, and a conflict is kept until it is resolved", () => {
    const once = foldLegacyNicknames([singer("alpha", { nickname: "Pancakes" }), singer("beta", { nickname: "pancakes" })]);
    expect(foldLegacyNicknames(once)).toEqual(once);
    expect(once.map(({ nickname }) => nickname)).toEqual(["Pancakes", "pancakes"]);
  });

  test("aliases stay searchable, whichever is preferred, and a folded nickname is searchable too", () => {
    const [folded] = foldLegacyNicknames([singer("alpha", { aliases: ["Al", "Captain Pancakes"], displayAlias: "Al", nickname: "The Boss" })]);
    for (const typed of ["al", "captain pan", "THE BOSS", "alpha"]) expect(searchDirectory([folded as Singer], typed), typed).toHaveLength(1);
  });

  test("a kept nickname is resolved explicitly in the directory: moved to the aliases, or removed", () => {
    const base: Snapshot = { ...emptySnapshot(), durable: { ...emptySnapshot().durable, directory: [
      singer("alpha", { nickname: "beta" }), singer("beta"),
    ] } };
    const edit = (nickname: string, aliases: readonly string[]) =>
      changeDirectory(base, [], { type: "edit", id: "alpha", username: "alpha", discordUserId: "", nickname, aliases });
    const moved = edit("", ["beta"]);
    expect(moved.kind === "changed" && only(moved.snapshot.durable.directory, "alpha")).toEqual({ id: "alpha", username: "alpha", aliases: ["beta"] });
    const removed = edit("", []);
    expect(removed.kind === "changed" && only(removed.snapshot.durable.directory, "alpha")).not.toHaveProperty("nickname");
    expect(removed.kind === "changed" ? (only(removed.snapshot.durable.directory, "alpha").aliases ?? []) : "rejected").toEqual([]);
    // An edit that says nothing about it keeps what was saved.
    const kept = edit("beta", []);
    expect(kept.kind === "changed" && only(kept.snapshot.durable.directory, "alpha").nickname).toBe("beta");
  });
});
