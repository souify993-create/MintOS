import { HomeDashboard } from "@/components/home-dashboard";

export default function Home() {
  return <HomeDashboard factoryAddress={process.env.NEXT_PUBLIC_MINTOS_FACTORY_ADDRESS ?? "0x2f7ff87e87cf0ce49c7e629474060bef79996290"} />;
}
