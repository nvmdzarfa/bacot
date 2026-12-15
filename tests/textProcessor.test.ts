import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_CENSORED_WORDS,
  DEFAULT_DICTIONARY,
  applyCensor,
  applyDictionary,
  formatSubtitleText,
  getVolumeTier,
  sliceRollingWords,
} from "../lib/textProcessor";

describe("BACOT text processor", () => {
  it("replaces preloaded Indonesian gaming slang case-insensitively on word boundaries", () => {
    const input = "Ayo ambil lor terus multi geng di tret baf sevej minyon";
    const output = applyDictionary(input, DEFAULT_DICTIONARY);
    assert.equal(
      output,
      "Ayo ambil Lord terus Ulti Gank di Turret Buff Savage Minion"
    );
  });

  it("does not replace partial substrings inside unrelated words", () => {
    const input = "lorong multimedia genggam";
    const output = applyDictionary(input, DEFAULT_DICTIONARY);
    assert.equal(output, "lorong multimedia genggam");
  });

  it("censors listed profanity when enabled and preserves text when disabled", () => {
    const input = "Woy ANJING goblok banget dah";
    assert.equal(
      applyCensor(input, DEFAULT_CENSORED_WORDS, true),
      "Woy *** *** banget dah"
    );
    assert.equal(
      applyCensor(input, DEFAULT_CENSORED_WORDS, false),
      "Woy ANJING goblok banget dah"
    );
  });

  it("keeps only the rolling last N words", () => {
    const input = "satu dua tiga empat lima enam tujuh delapan sembilan";
    assert.equal(sliceRollingWords(input, 7), "tiga empat lima enam tujuh delapan sembilan");
    assert.equal(sliceRollingWords(input, 4), "enam tujuh delapan sembilan");
  });

  it("handles regex special characters safely in custom dictionary rules", () => {
    const output = formatSubtitleText("c++ mantap banget bro", {
      dictionary: [{ id: "custom-1", from: "mantap", to: "GGWP" }],
      censoredWords: ["bro"],
      censorEnabled: true,
      maxWords: 7,
      uppercase: true,
    });
    assert.equal(output, "C++ GGWP BANGET ***");
  });

  it("maps live volume into Santai, Ngegas, and Teriak tiers", () => {
    assert.equal(getVolumeTier(0, 55, 80), "santai");
    assert.equal(getVolumeTier(55, 55, 80), "santai");
    assert.equal(getVolumeTier(56, 55, 80), "ngegas");
    assert.equal(getVolumeTier(80, 55, 80), "ngegas");
    assert.equal(getVolumeTier(81, 55, 80), "teriak");
    assert.equal(getVolumeTier(100, 55, 80), "teriak");
  });
});
