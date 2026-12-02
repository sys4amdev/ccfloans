import { ApplicationForm } from "@/components/forms/application-form";

const LoanPage = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen py-2">
      <h1 className="text-4xl font-bold mb-4">Apply for a Loan</h1>
      <p className="text-lg text-gray-600 mb-8">
        Please fill out the form below to apply for a loan.
      </p>

      <div className="mx-auto max-w-6xl">
        <ApplicationForm />
      </div>
    </div>
  );
};

export default LoanPage;
