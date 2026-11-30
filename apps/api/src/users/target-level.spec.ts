import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { describe, expect, it } from "vitest";
import { UpdateProfileDto } from "./users.controller.js";

const errorsOf = (body: object) => validateSync(plainToInstance(UpdateProfileDto, body)).map((e) => e.property);

describe("targetLevel (NP-411)", () => {
  it("accepts N5…N1 and an absent value", () => {
    for (const targetLevel of ["N5", "N4", "N3", "N2", "N1"]) expect(errorsOf({ targetLevel })).toEqual([]);
    expect(errorsOf({})).toEqual([]);
  });

  it("refuses anything else", () => {
    for (const targetLevel of ["n3", "N6", "N0", "", 3, ["N3"]]) expect(errorsOf({ targetLevel })).toEqual(["targetLevel"]);
  });
});
