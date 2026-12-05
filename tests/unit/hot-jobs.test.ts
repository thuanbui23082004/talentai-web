import { describe, expect, it } from "vitest";
import { searchMockJobs } from "@/server/bff/public/mock-jobs";
import example from "../../contracts/examples/hot-jobs.json";

describe("hot job search", () => {
    it("returns only hot jobs and matches the contract example", async () => {
        const response = searchMockJobs(new URLSearchParams("hotOnly=true&pageSize=6"));
        expect(response.status).toBe(200);
        const body = await response.json();
        expect(body.items).toEqual(example.items);
        expect(body.meta).toEqual(example.meta);
    });

    it("combines hot status with location and pagination", async () => {
        const response = searchMockJobs(new URLSearchParams("hotOnly=true&city=Đà+Nẵng&pageSize=1"));
        const body = await response.json();
        expect(body.items).toHaveLength(1);
        expect(body.items[0]).toMatchObject({ isHot: true, location: { city: "Đà Nẵng" } });
        expect(body.meta).toMatchObject({ page: 1, pageSize: 1, totalItems: 1 });
    });

    it("paginates the hot list before returning cards", async () => {
        const response = searchMockJobs(new URLSearchParams("hotOnly=true&page=2&pageSize=1"));
        const body = await response.json();
        expect(body.items).toEqual([example.items[1]]);
        expect(body.meta).toEqual({ page: 2, pageSize: 1, totalItems: 6, totalPages: 6 });
    });

    it("returns an empty list for a location without hot jobs", async () => {
        const response = searchMockJobs(new URLSearchParams("hotOnly=true&city=Bến+Tre"));
        expect((await response.json()).items).toEqual([]);
    });

    it("does not restrict the list when hotOnly is false", async () => {
        const filtered = searchMockJobs(new URLSearchParams("hotOnly=false"));
        const all = searchMockJobs(new URLSearchParams());
        expect((await filtered.json()).items).toEqual((await all.json()).items);
    });

    it("rejects invalid boolean values", () => {
        expect(searchMockJobs(new URLSearchParams("hotOnly=1")).status).toBe(422);
    });
});
