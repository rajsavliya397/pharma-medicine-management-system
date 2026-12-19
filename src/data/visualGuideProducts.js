const medicineRows = [
  ["Paracetamol", "Analgesic & antipyretic"],
  ["Ibuprofen", "Pain relief"],
  ["Aspirin", "Pain relief"],
  ["Amoxicillin", "Antibiotic"],
  ["Azithromycin", "Antibiotic"],
  ["Ciprofloxacin", "Antibiotic"],
  ["Metformin", "Diabetes care"],
  ["Glimepiride", "Diabetes care"],
  ["Sitagliptin", "Diabetes care"],
  ["Insulin glargine", "Diabetes care", "vial"],
  ["Atorvastatin", "Cholesterol care"],
  ["Rosuvastatin", "Cholesterol care"],
  ["Amlodipine", "Blood pressure care"],
  ["Losartan", "Blood pressure care"],
  ["Telmisartan", "Blood pressure care"],
  ["Enalapril", "Blood pressure care"],
  ["Metoprolol", "Cardiovascular care"],
  ["Atenolol", "Cardiovascular care"],
  ["Furosemide", "Diuretic"],
  ["Hydrochlorothiazide", "Diuretic"],
  ["Omeprazole", "Digestive health"],
  ["Pantoprazole", "Digestive health"],
  ["Esomeprazole", "Digestive health"],
  ["Ranitidine", "Digestive health"],
  ["Cetirizine", "Allergy care"],
  ["Loratadine", "Allergy care"],
  ["Levocetirizine", "Allergy care"],
  ["Montelukast", "Respiratory care"],
  ["Salbutamol", "Respiratory care", "inhaler"],
  ["Budesonide", "Respiratory care", "inhaler"],
  ["Prednisolone", "Corticosteroid"],
  ["Dexamethasone", "Corticosteroid"],
  ["Diclofenac", "Pain relief"],
  ["Naproxen", "Pain relief"],
  ["Tramadol", "Pain management"],
  ["Gabapentin", "Neurology"],
  ["Pregabalin", "Neurology"],
  ["Sertraline", "Mental health"],
  ["Fluoxetine", "Mental health"],
  ["Escitalopram", "Mental health"],
  ["Alprazolam", "Mental health"],
  ["Clonazepam", "Mental health"],
  ["Levothyroxine", "Endocrine care"],
  ["Ferrous sulfate", "Supplement"],
  ["Calcium carbonate", "Supplement"],
  ["Vitamin D3", "Supplement"],
  ["Zinc sulfate", "Supplement"],
  ["Ondansetron", "Digestive health"],
  ["Domperidone", "Digestive health"],
  ["Oral rehydration salts", "Rehydration", "sachet"]
];

const cosmeticRows = [
  {
    name: "Cetaphil Healthy Renew Micellar Cleanser",
    category: "Skincare",
    demoPrice: 1250,
    description: "Micellar cleanser reference photo. Check the actual package for size, ingredients, and directions.",
    imageUrl: "/medicine-images/cosmetics/cetaphil-micellar-cleanser.webp",
    illustrationType: "bottle"
  },
  {
    name: "Simple Refreshing Facial Wash",
    category: "Skincare",
    demoPrice: 299,
    description: "Facial wash reference photo. Verify ingredients and usage instructions on the product label.",
    imageUrl: "/medicine-images/cosmetics/simple-facial-wash.webp",
    illustrationType: "tube"
  },
  {
    name: "Yuzu Daily Facial Cleanser",
    category: "Skincare",
    demoPrice: 249,
    description: "Facial cleanser reference photo. Brand and pack details should be confirmed from the actual item.",
    imageUrl: "/medicine-images/cosmetics/yuzu-facial-cleanser.webp",
    illustrationType: "tube"
  },
  {
    name: "Proactiv Revitalizing Toner",
    category: "Skincare",
    demoPrice: 899,
    description: "Toner reference photo. Use the product's own label for ingredient and application details.",
    imageUrl: "/medicine-images/cosmetics/proactiv-toner.webp",
    illustrationType: "bottle"
  },
  {
    name: "20% Vitamin C Serum",
    category: "Skincare",
    demoPrice: 799,
    description: "Vitamin C serum reference photo. Confirm the concentration and full ingredient list on the package.",
    imageUrl: "/medicine-images/cosmetics/vitamin-c-serum.webp",
    illustrationType: "dropper"
  },
  {
    name: "Minimalist Multi-Peptides 10% Face Serum",
    category: "Skincare",
    demoPrice: 699,
    description: "Peptide serum reference photo. Check the actual label for ingredients and directions.",
    imageUrl: "/medicine-images/cosmetics/minimalist-peptide-serum.webp",
    illustrationType: "dropper"
  },
  {
    name: "Hyaluronic Acid Serum",
    category: "Skincare",
    demoPrice: 599,
    description: "Hyaluronic acid serum reference photo. Brand and ingredient details may vary by product.",
    imageUrl: "/medicine-images/cosmetics/hyaluronic-acid-serum.webp",
    illustrationType: "dropper"
  },
  {
    name: "CeraVe Moisturizing Cream",
    category: "Skincare",
    demoPrice: 1199,
    description: "Moisturizing cream reference photo. Verify the size and ingredient list on the actual container.",
    imageUrl: "/medicine-images/cosmetics/cerave-moisturizing-cream.webp",
    illustrationType: "tube"
  },
  {
    name: "Lakme Perfect Radiance Day Creme",
    category: "Skincare",
    demoPrice: 450,
    description: "Day cream reference photo. Check the product packaging for directions and ingredients.",
    imageUrl: "/medicine-images/cosmetics/lakme-day-creme.webp",
    illustrationType: "compact"
  },
  {
    name: "L'Oréal Paris Age Perfect Night Cream",
    category: "Skincare",
    demoPrice: 899,
    description: "Night cream reference photo. Product formulation and directions should be checked on its label.",
    imageUrl: "/medicine-images/cosmetics/loreal-night-cream.webp",
    illustrationType: "compact"
  },
  {
    name: "COSMO SPF 30 Sunscreen Cream",
    category: "Sun care",
    demoPrice: 299,
    description: "Sunscreen reference photo. Confirm the exact SPF, usage directions, and expiry on the actual package.",
    imageUrl: "/medicine-images/cosmetics/cosmo-spf-30-sunscreen.webp",
    illustrationType: "tube"
  },
  {
    name: "Lotus Herbals Safe Sun SPF 50 Matte Gel",
    category: "Sun care",
    demoPrice: 399,
    description: "Sunscreen gel reference photo. Check the actual label for SPF and application instructions.",
    imageUrl: "/medicine-images/cosmetics/lotus-spf-50-mattegel.webp",
    illustrationType: "tube"
  },
  {
    name: "Garnier SkinActive BB Cream",
    category: "Makeup",
    demoPrice: 399,
    description: "BB cream reference photo. Shade and formulation should be confirmed from the product packaging.",
    imageUrl: "/medicine-images/cosmetics/garnier-bb-cream.webp",
    illustrationType: "tube"
  },
  {
    name: "IT Cosmetics CC+ Cream SPF 50",
    category: "Makeup",
    demoPrice: 1999,
    description: "CC cream reference photo. Check shade, SPF labeling, and instructions on the actual product.",
    imageUrl: "/medicine-images/cosmetics/it-cosmetics-cc-cream.webp",
    illustrationType: "tube"
  },
  {
    name: "Revlon Illuminance Skin-Caring Foundation",
    category: "Makeup",
    demoPrice: 1299,
    description: "Foundation reference photo. The pictured shade is only an example; confirm the shade on the pack.",
    imageUrl: "/medicine-images/cosmetics/revlon-foundation.webp",
    illustrationType: "bottle"
  },
  {
    name: "Radiant Concealer",
    category: "Makeup",
    demoPrice: 599,
    description: "Concealer reference photo. Brand, shade, and pack size are not verified in this demo entry.",
    imageUrl: "/medicine-images/cosmetics/radiant-concealer.webp",
    illustrationType: "makeup-stick"
  },
  {
    name: "Faces Canada Weightless Stay Matte Compact",
    category: "Makeup",
    demoPrice: 550,
    description: "Compact powder reference photo. Check the actual packaging for shade and product details.",
    imageUrl: "/medicine-images/cosmetics/faces-canada-compact.webp",
    illustrationType: "compact"
  },
  {
    name: "Kevyn Aucoin Smooth & Set Loose Powder",
    category: "Makeup",
    demoPrice: 2800,
    description: "Loose powder reference photo. The image includes an accessory; verify included items with the seller.",
    imageUrl: "/medicine-images/cosmetics/kevyn-aucoin-loose-powder.webp",
    illustrationType: "compact"
  },
  {
    name: "e.l.f. Hydrating Face Primer",
    category: "Makeup",
    demoPrice: 449,
    description: "Face primer reference photo. Check the actual label for ingredients and application instructions.",
    imageUrl: "/medicine-images/cosmetics/elf-hydrating-primer.webp",
    illustrationType: "bottle"
  },
  {
    name: "Everyday Makeup Essentials Set",
    category: "Makeup",
    demoPrice: 1499,
    description: "Makeup set reference photo. Exact products and contents should be confirmed before purchase.",
    imageUrl: "/medicine-images/cosmetics/makeup-essentials-set.webp",
    illustrationType: "compact"
  },
  {
    name: "Revolution Super Bronzer",
    category: "Makeup",
    demoPrice: 699,
    description: "Bronzer reference photo. Confirm shade and product details on the original packaging.",
    imageUrl: "/medicine-images/cosmetics/revolution-super-bronzer.webp",
    illustrationType: "compact"
  },
  {
    name: "Eyeshadow Palette Set",
    category: "Makeup",
    demoPrice: 1799,
    description: "Eyeshadow palette reference photo. The image shows a selection; exact palette contents may vary.",
    imageUrl: "/medicine-images/cosmetics/eyeshadow-palette-set.webp",
    illustrationType: "compact"
  },
  {
    name: "Maybelline Hypergloss Liquid Eyeliner",
    category: "Makeup",
    demoPrice: 499,
    description: "Liquid eyeliner reference photo. Check the actual product for shade and application details.",
    imageUrl: "/medicine-images/cosmetics/liquid-eyeliner.webp",
    illustrationType: "makeup-stick"
  },
  {
    name: "Lakme Eyeconic Kajal",
    category: "Makeup",
    demoPrice: 350,
    description: "Kajal reference photo. Verify shade and directions from the actual packaging.",
    imageUrl: "/medicine-images/cosmetics/lakme-eyeconic-kajal.webp",
    illustrationType: "makeup-stick"
  },
  {
    name: "Maybelline Sky High Mascara",
    category: "Makeup",
    demoPrice: 799,
    description: "Mascara reference photo. Confirm shade, ingredients, and product details on the package.",
    imageUrl: "/medicine-images/cosmetics/maybelline-sky-high-mascara.webp",
    illustrationType: "makeup-stick"
  },
  {
    name: "Eyebrow Pencil Duo",
    category: "Makeup",
    demoPrice: 599,
    description: "Eyebrow pencil reference photo. Brand and shade are not verified in this demo entry.",
    imageUrl: "/medicine-images/cosmetics/eyebrow-pencil-duo.webp",
    illustrationType: "makeup-stick"
  }
];

const medicineImageUrls = {
  Paracetamol: "/medicine-images/medicines/paracetamol.png",
  Ibuprofen: "/medicine-images/medicines/ibuprofen.png",
  Aspirin: "/medicine-images/medicines/aspirin.png",
  Amoxicillin: "/medicine-images/medicines/amoxicillin.png",
  Azithromycin: "/medicine-images/medicines/azithromycin.png",
  Ciprofloxacin: "/medicine-images/medicines/ciprofloxacin.png",
  Metformin: "/medicine-images/medicines/metformin.png",
  Glimepiride: "/medicine-images/medicines/glimepiride.png",
  Sitagliptin: "/medicine-images/medicines/sitagliptin.png",
  "Insulin glargine": "/medicine-images/medicines/insulin-glargine.png",
  Atorvastatin: "/medicine-images/medicines/atorvastatin.png",
  Rosuvastatin: "/medicine-images/medicines/rosuvastatin.png",
  Amlodipine: "/medicine-images/medicines/amlodipine.png",
  Losartan: "/medicine-images/medicines/losartan.png",
  Telmisartan: "/medicine-images/medicines/telmisartan.png",
  Enalapril: "/medicine-images/medicines/enalapril.png",
  Metoprolol: "/medicine-images/medicines/metoprolol.png",
  Atenolol: "/medicine-images/medicines/atenolol.png",
  Furosemide: "/medicine-images/medicines/furosemide.png",
  Hydrochlorothiazide: "/medicine-images/medicines/hydrochlorothiazide.png",
  Omeprazole: "/medicine-images/medicines/omeprazole.png",
  Pantoprazole: "/medicine-images/medicines/pantoprazole.png",
  Esomeprazole: "/medicine-images/medicines/esomeprazole.png",
  Salbutamol: "/medicine-images/medicines/ventolin.png",
  Budesonide: "/medicine-images/medicines/budesonide.png",
  Dexamethasone: "/medicine-images/medicines/dexamethasone.png"
};

const medicineDescriptions = {
  Paracetamol: "A common pain-reliever and fever-reducing medicine. Dose and suitability vary; follow the product label or pharmacist's advice.",
  Ibuprofen: "A pain and inflammation-relief medicine belonging to the NSAID group. It may not be suitable for everyone.",
  Aspirin: "Used for pain relief or cardiovascular prevention in certain people. It should only be used as directed by a healthcare professional.",
  Amoxicillin: "A prescription antibiotic used for susceptible bacterial infections. It does not treat viral infections.",
  Azithromycin: "A prescription antibiotic used for selected bacterial infections. Use the prescribed dose and complete the course.",
  Ciprofloxacin: "A prescription antibiotic used for specific bacterial infections. Follow medical advice and check possible interactions.",
  Metformin: "A commonly prescribed diabetes medicine that helps control blood glucose. Medical monitoring may be required.",
  Glimepiride: "A prescription medicine used to help lower blood sugar in type 2 diabetes. It can cause low blood sugar.",
  Sitagliptin: "A prescription diabetes medicine used to improve blood-sugar control, usually in type 2 diabetes.",
  "Insulin glargine": "A long-acting insulin used to manage diabetes. It requires correct injection technique and glucose monitoring.",
  Atorvastatin: "A cholesterol-lowering medicine used to reduce cardiovascular risk. Regular medical review may be advised.",
  Rosuvastatin: "A statin medicine used to lower cholesterol and reduce cardiovascular risk when prescribed.",
  Amlodipine: "A medicine used to treat high blood pressure and some heart-related conditions. Doses vary by patient.",
  Losartan: "A prescription medicine used to lower blood pressure and protect certain organs in heart or kidney disease.",
  Telmisartan: "An angiotensin receptor blocker used to treat high blood pressure and lower cardiovascular risk.",
  Enalapril: "An ACE inhibitor used for high blood pressure and heart failure. Blood pressure and kidney function need monitoring.",
  Metoprolol: "A beta-blocker used for high blood pressure, chest pain, irregular heart rhythm, or heart failure.",
  Atenolol: "A beta-blocker used to manage high blood pressure and selected heart conditions. Do not stop suddenly without advice.",
  Furosemide: "A prescription diuretic used to remove excess fluid in heart, kidney, or liver conditions.",
  Hydrochlorothiazide: "A diuretic medicine used for high blood pressure and fluid retention. Regular electrolyte monitoring may be needed.",
  Omeprazole: "A proton-pump inhibitor used to reduce stomach acid in reflux, ulcers, and related conditions.",
  Pantoprazole: "A prescription or pharmacist-recommended acid-reduction medicine used for reflux and acid-related conditions.",
  Esomeprazole: "A proton-pump inhibitor used to reduce stomach acid in reflux and erosive acid-related conditions.",
  Salbutamol: "A fast-acting inhaler medicine used to relax the airways during asthma or breathing difficulties.",
  Budesonide: "An inhaled corticosteroid used as maintenance treatment to reduce airway inflammation in asthma.",
  Dexamethasone: "A corticosteroid used for selected inflammatory, allergic, or immune conditions under medical supervision."
};

export const medicineGuideProducts = medicineRows
  .filter(([name]) => Boolean(medicineImageUrls[name]))
  .map(([name, category, requestedIllustrationType], index) => ({
    id: `medicine-${index + 1}`,
    name,
    category,
    kind: "medicine",
    illustrationType: requestedIllustrationType || "tablet-box",
    imageUrl: medicineImageUrls[name],
    description: medicineDescriptions[name]
  }));

export const cosmeticGuideProducts = cosmeticRows.map((product, index) => ({
  id: `cosmetic-${index + 1}`,
  ...product,
  kind: "cosmetic",
}));
