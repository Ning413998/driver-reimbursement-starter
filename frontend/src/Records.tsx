import type { Viewer } from "./api.ts";

export function Records({ viewer }: { viewer: Viewer }) {
  return (
    <section className="panel" aria-labelledby="records-heading">
      <h2 id="records-heading">{viewer.canReview ? "财务后台" : "我的报销"}</h2>
    </section>
  );
}
