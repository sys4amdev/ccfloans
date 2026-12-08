import { Phone, Clock3 } from "lucide-react";

const UtilityBar = ({ phone }: { phone: string }) => {
  return (
    <div className="hidden bg-slate-800 text-slate-100 md:block">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-2 text-xs">
        <div className="flex items-center gap-2">
          <Clock3 className="size-3.5 text-orange-300" />
          <span>Monday – Friday</span>
          <span className="text-slate-500">|</span>
          <span>8:00 AM – 5:00 PM</span>
        </div>

        <a
          href={`tel:${phone.replace(/\s/g, "")}`}
          className="flex items-center gap-2 font-medium transition-colors hover:text-orange-300"
        >
          <Phone className="size-3.5 text-orange-300" />
          {phone}
        </a>
      </div>
    </div>
  );
};

export default UtilityBar;
