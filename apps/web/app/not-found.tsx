import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page" style={{ padding: "6rem 0" }}>
      <p className="eyebrow">404</p>
      <h1>Nothing on this frequency.</h1>
      <p className="lede">That page doesn&apos;t exist, or it moved.</p>
      <p>
        <Link href="/work" className="btn btn-primary">
          See the work
        </Link>
      </p>
    </div>
  );
}
