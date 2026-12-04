// src/app/loading.tsx

import { Skeleton } from "@/components/ui/skeleton";

const Loading = () => {
  return (
    <div className="max-w-7xl mx-auto flex flex-col items-center justify-center min-h-screen">
      <Skeleton />
    </div>
  );
};

export default Loading;
