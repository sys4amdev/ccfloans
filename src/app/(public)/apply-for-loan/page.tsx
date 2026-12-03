// src/app/(public)/apply-for-loan/page.tsx

import { ExistingClientForm } from "@/components/forms/existing-applicant-form";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import Link from "next/link";

const LoanPage = () => {
  return (
    <>
      <div className="max-w-7xl bg-background mx-auto flex flex-col min-h-screen px-4 py-4 sm:py-8">
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 sm:gap-12">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/" />}>
                  Home{" "}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />

              <BreadcrumbItem>
                <BreadcrumbPage>Apply for loan</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="grid sm:col-span-3">
            <ExistingClientForm />
          </div>
          <div></div>
        </div>
      </div>
    </>
  );
};

export default LoanPage;
