import { describe, expect, it } from "vitest";

import { chooseOrganisationSlot, organisationOptionsForSlot } from "@/lib/mentor/program-enrollment-shared";

const options = [
  { id: "about", name: "AboutCode" },
  { id: "accord", name: "Accord Project" },
  { id: "aossie", name: "AOSSIE" },
  { id: "cdli", name: "CDLI" },
];

describe("mentor organisation choices", () => {
  it("hides an earlier organisation from the later lists", () => {
    const chosen = ["about", "accord", ""];
    expect(organisationOptionsForSlot(options, chosen, 0).map((option) => option.id)).toEqual(["about", "accord", "aossie", "cdli"]);
    expect(organisationOptionsForSlot(options, chosen, 1).map((option) => option.id)).toEqual(["accord", "aossie", "cdli"]);
    expect(organisationOptionsForSlot(options, chosen, 2).map((option) => option.id)).toEqual(["aossie", "cdli"]);
  });

  it("clears a later choice when an earlier list takes that organisation", () => {
    expect(chooseOrganisationSlot(["about", "accord", "aossie"], 0, "accord")).toEqual(["accord", "", "aossie"]);
    expect(chooseOrganisationSlot(["about", "accord", "aossie"], 1, "aossie")).toEqual(["about", "aossie", ""]);
  });
});
