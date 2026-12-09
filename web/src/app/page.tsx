import FormDashboard from "@/components/FormDashboard";
import { loadEkstraklasaDataset } from "@/lib/formData";

export default async function HomePage() {
  const dataset = await loadEkstraklasaDataset();
  return <FormDashboard dataset={dataset} />;
}