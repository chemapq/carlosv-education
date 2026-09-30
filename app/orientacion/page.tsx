"use client";

import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Orientacion } from "@/components/Orientacion";
import { Lion } from "@/components/Logo";

export default function OrientacionPage() {
  return (
    <>
      <SiteHeader />
      <section className="relative overflow-hidden">
        <Lion size={520} className="lion-water -right-20 top-10 hidden lg:block" />
        <div className="container-cve py-12 md:py-16">
          <div className="mx-auto max-w-3xl">
            <Orientacion />
          </div>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
