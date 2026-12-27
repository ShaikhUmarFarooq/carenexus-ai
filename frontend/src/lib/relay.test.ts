import {expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {relay} from "./relay";

it("blocks foreign and opaque origins even without browser fetch metadata",async()=>{
  const fetcher=vi.spyOn(globalThis,"fetch");
  try{
    for(const origin of ["https://outside.example","null"]){
      const r=new NextRequest("https://preview.example/api/v1/auth/login",
        {method:"POST",headers:{origin,"content-type":"application/json"},body:"{}"});
      expect((await relay(r,"auth","login")).status).toBe(403);
    }
    expect(fetcher).not.toHaveBeenCalled();
  }finally{fetcher.mockRestore();}
});
