import BmiCalculatorClient from "@/components/bmi/BmiCalculatorClient";

export const metadata = {
  title: "BMI Calculator | KP WELLORA",
  description:
    "Calculate your Body Mass Index with the live KP WELLORA fitness calculator.",
};

export default function BmiPage() {
  return <BmiCalculatorClient />;
}
