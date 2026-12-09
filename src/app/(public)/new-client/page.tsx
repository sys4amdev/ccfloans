import { ApplicationForm } from "@/components/forms/application-form";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { MoveRight } from "lucide-react";
import Link from "next/link";

import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Apply for a Loan: New Customers",
  description:
    "New to CCFLoans? Apply for a loan in three short steps. Have your bank account details and a photo of your ID ready. Approval is not guaranteed.",
  path: "/new-client",
});

function NewCustomerPage() {
  return (
    <>
      <div className="bg-emerald-800 text-white font-extrabold py-3 px-4 mb-6">
        <div className="max-w-7xl mx-auto px-4">
          <h1 className="text-3xl sm:text-5xl">
            New Customer Form: Registar & apply
          </h1>
          <p className="mt-0.5 text-xs font-light  text-slate-300 sm:text-sm">
            3 short steps · about 2 minutes
          </p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between">
          <Breadcrumb className="mb-4 sm:mb-8">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/" />}>
                  Home{" "}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />

              <BreadcrumbItem>
                <BreadcrumbPage>Register</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex flex-col items-start justify-center">
            <Link
              href="/existing-client"
              className="shrink-0 text-sm font-medium text-orange-600 transition-colors hover:text-orange-700"
            >
              Existing Client? Apply here
              <MoveRight className="mr-1 inline size-3.5" />
            </Link>
          </div>
        </div>
        <section className="px-4 mx-auto max-w-5xl">
          <ApplicationForm />
        </section>
      </div>
    </>
  );
}

export default NewCustomerPage;
