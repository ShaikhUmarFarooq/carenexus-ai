import { expect, test } from "vitest";
import { day, filterDoctors, type Listing } from "./api";

const base: Listing = {listing:"a", name:"River Example", specialty:"Medicine", qualifications:"Demo",
  address:"Park", location:"Pune", clinic:"Willow", fee:700, rating:null, reviews:0,
  slots:[{id:"one",starts_at:"2027-01-01T18:30:00Z"}]};
const docs=[base,{...base,listing:"b",name:"Sage",clinic:"Cedar",location:"Mumbai",fee:300,
  slots:[{id:"two",starts_at:"2027-01-01T18:00:00Z"}]}, {...base,listing:"c",fee:600,slots:[]}];
const empty={term:"",specialty:"",location:"",fee:"",date:"",sort:"soonest",available:false};
const find=(values:Partial<typeof empty>)=>filterDoctors(docs,{...empty,...values}).map(d=>d.listing);

test("dates use IST at midnight",()=>{
  expect(day("2027-01-01T18:30:00Z")).toBe("2027-01-02");
  expect(find({date:"2027-01-02"})).toEqual(["a"]);
  expect(find({date:"2027-01-01"})).toEqual(["b"]);
});
test("fee and availability sorting preserves the original directory",()=>{
  expect(find({})).toEqual(["b","a","c"]);
  expect(find({sort:"low"})).toEqual(["b","c","a"]);
  expect(find({sort:"high"})).toEqual(["a","c","b"]);
  expect(docs[0]).toBe(base);
});
test("matches search words across fields and combines filters",()=>{
  expect(find({term:"WILLOW Pune example medicine",available:true})).toEqual(["a"]);
  expect(find({specialty:"Medicine",location:"Pune",fee:"600"})).toEqual(["c"]);
  expect(find({location:"Mumbai",fee:"299"})).toEqual([]);
});
