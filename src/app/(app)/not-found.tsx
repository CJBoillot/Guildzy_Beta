import Link from "next/link";

export default function NotFound() {
  return (
    <section className="glass p-6">
      <h1 className="text-2xl font-bold">That page isn&apos;t here</h1>
      <p className="mt-2 text-muted">
        The player or page you were looking for can&apos;t be found.
      </p>
      <Link href="/discover" className="btn-primary mt-5">
        Back to Discover
      </Link>
    </section>
  );
}
