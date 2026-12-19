import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import connectDB from "./config/db.js";

import User from "./models/User.js";
import Supplier from "./models/Supplier.js";
import Medicine from "./models/Medicine.js";
import Category from "./models/Category.js";
import Review from "./models/Review.js";

const seedData = async () => {
  try {
    await connectDB();

    // Admin
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;
    const name = process.env.ADMIN_NAME || "Pharmacy Admin";

    if (!email || !password) {
      throw new Error("Admin credentials missing in .env");
    }

    if (password.length < 8) {
      throw new Error("Admin password must be at least 8 characters");
    }

    const existingAdmin = await User.findOne({
      email: email.toLowerCase()
    });

    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(password, 12);

      await User.create({
        name,
        email,
        password: hashedPassword,
        role: "admin"
      });

      console.log("Admin created");
    } else {
      console.log("Admin already exists");
    }

    // Sample supplier
    let supplier = await Supplier.findOne({
      name: "Demo Pharma Distributor"
    });

    if (!supplier) {
      supplier = await Supplier.create({
        name: "Demo Pharma Distributor",
        companyName: "Demo Pharma Pvt Ltd",
        phone: "9876543210",
        email: "demo@example.com",
        address: "Ahmedabad, Gujarat",
        gstNumber: ""
      });

      console.log("Sample supplier created");
    }

    // Sample medicines
    let cosmeticsCategory = await Category.findOne({ slug: "cosmetics" });
    if (!cosmeticsCategory) {
      cosmeticsCategory = await Category.create({
        name: "Cosmetics",
        slug: "cosmetics",
        description: "Skincare and makeup reference products.",
        sortOrder: 20,
        isActive: true
      });
    } else if (!cosmeticsCategory.isActive) {
      cosmeticsCategory.isActive = true;
      await cosmeticsCategory.save();
    }

    const medicineCount = await Medicine.countDocuments();
    const futureDate = (months) => {
      const date = new Date();
      date.setMonth(date.getMonth() + months);
      return date;
    };

    const sampleMedicines = [
      {
        name: "Paracip 500 (Paracetamol 500 mg)",
        genericName: "Paracetamol 500 mg",
        category: "Pain Relief",
        manufacturer: "Cipla",
        description: "A common pain-reliever and fever-reducing medicine. Dose and suitability vary; follow the product label or pharmacist's advice.",
        imageUrl: "/medicine-images/medicines/paracetamol.png",
        images: [{
          url: "/medicine-images/medicines/paracetamol.png",
          alt: "Paracetamol medicine reference",
          sortOrder: 0
        }],
        batchNumber: "PCM-2026-001",
        purchasePrice: 2,
        sellingPrice: 3,
        quantity: 500,
        minimumStock: 50,
        expiryDate: futureDate(18),
        supplier: supplier._id,
        location: "Rack A1",
        prescriptionRequired: false
      },
      {
        name: "Cetzine 10 mg (Cetirizine)",
        genericName: "Cetirizine hydrochloride 10 mg",
        category: "Other",
        manufacturer: "Dr. Reddy's Laboratories",
        imageUrl: "/medicine-images/cetzine-10mg.jpg",
        batchNumber: "CTZ-2026-001",
        purchasePrice: 3,
        sellingPrice: 5,
        quantity: 200,
        minimumStock: 30,
        expiryDate: futureDate(12),
        supplier: supplier._id,
        location: "Rack A2",
        prescriptionRequired: false
      },
      {
        name: "Limcee 500 mg Orange Chewable Tablet",
        genericName: "Ascorbic acid 500 mg",
        category: "Vitamin",
        manufacturer: "Abbott",
        imageUrl: "/medicine-images/limcee-500-orange-chewable.jpg",
        batchNumber: "VTC-2026-001",
        purchasePrice: 4,
        sellingPrice: 7,
        quantity: 15,
        minimumStock: 25,
        expiryDate: futureDate(2),
        supplier: supplier._id,
        location: "Rack B1",
        prescriptionRequired: false
      },
      {
        name: "Pepfiz Orange Effervescent Tablet",
        genericName: "Fungal Diastase 20 mg + Papain 60 mg + Simethicone 25 mg",
        category: "Antacid",
        manufacturer: "Sun Pharmaceutical Industries",
        imageUrl: "/medicine-images/pepfiz-orange-effervescent.jpg",
        batchNumber: "ANT-2026-001",
        purchasePrice: 5,
        sellingPrice: 8,
        quantity: 100,
        minimumStock: 20,
        expiryDate: futureDate(15),
        supplier: supplier._id,
        location: "Rack B2",
        prescriptionRequired: false
      },
      ...[
        ["Ibuprofen", "Ibuprofen", "Pain Relief", "pain and inflammation relief", "ibuprofen.png", 12, true],
        ["Aspirin", "Aspirin", "Pain Relief", "pain relief or cardiovascular prevention when directed", "aspirin.png", 10, true],
        ["Amoxicillin", "Amoxicillin", "Antibiotic", "treatment of susceptible bacterial infections", "amoxicillin.png", 120, true],
        ["Azithromycin", "Azithromycin", "Antibiotic", "treatment of selected bacterial infections", "azithromycin.png", 180, true],
        ["Ciprofloxacin", "Ciprofloxacin", "Antibiotic", "treatment of specific bacterial infections", "ciprofloxacin.png", 150, true],
        ["Metformin", "Metformin", "Diabetes", "blood-sugar control in type 2 diabetes", "metformin.png", 45, true],
        ["Glimepiride", "Glimepiride", "Diabetes", "blood-sugar control in type 2 diabetes", "glimepiride.png", 70, true],
        ["Sitagliptin", "Sitagliptin", "Diabetes", "blood-sugar control in type 2 diabetes", "sitagliptin.png", 220, true],
        ["Insulin glargine", "Insulin glargine", "Diabetes", "long-acting insulin for diabetes management", "insulin-glargine.png", 650, true],
        ["Atorvastatin", "Atorvastatin", "Cardiovascular", "cholesterol lowering and cardiovascular risk reduction", "atorvastatin.png", 95, true],
        ["Rosuvastatin", "Rosuvastatin", "Cardiovascular", "cholesterol lowering and cardiovascular risk reduction", "rosuvastatin.png", 150, true],
        ["Amlodipine", "Amlodipine", "Cardiovascular", "management of high blood pressure", "amlodipine.png", 55, true],
        ["Losartan", "Losartan", "Cardiovascular", "management of high blood pressure", "losartan.png", 80, true],
        ["Telmisartan", "Telmisartan", "Cardiovascular", "management of high blood pressure", "telmisartan.png", 110, true],
        ["Enalapril", "Enalapril", "Cardiovascular", "high blood pressure and heart failure management", "enalapril.png", 90, true],
        ["Metoprolol", "Metoprolol", "Cardiovascular", "management of blood pressure and selected heart conditions", "metoprolol.png", 75, true],
        ["Atenolol", "Atenolol", "Cardiovascular", "management of blood pressure and selected heart conditions", "atenolol.png", 65, true],
        ["Furosemide", "Furosemide", "Other", "removal of excess fluid in selected heart, kidney or liver conditions", "furosemide.png", 35, true],
        ["Hydrochlorothiazide", "Hydrochlorothiazide", "Other", "management of blood pressure and fluid retention", "hydrochlorothiazide.png", 40, true],
        ["Omeprazole", "Omeprazole", "Antacid", "reducing stomach acid in reflux and ulcer-related conditions", "omeprazole.png", 80, false],
        ["Pantoprazole", "Pantoprazole", "Antacid", "reducing stomach acid in reflux and acid-related conditions", "pantoprazole.png", 95, false],
        ["Esomeprazole", "Esomeprazole", "Antacid", "reducing stomach acid in reflux and erosive conditions", "esomeprazole.png", 130, false],
        ["Salbutamol", "Salbutamol", "Cold & Cough", "fast relief of airway narrowing in asthma or breathing difficulty", "ventolin.png", 180, true],
        ["Budesonide", "Budesonide", "Cold & Cough", "maintenance control of airway inflammation in asthma", "budesonide.png", 320, true],
        ["Dexamethasone", "Dexamethasone", "Other", "selected inflammatory, allergic or immune conditions", "dexamethasone.png", 140, true]
      ].map(([name, genericName, category, purpose, fileName, sellingPrice, prescriptionRequired], index) => {
        const fileUrl = `/medicine-images/medicines/${fileName}`;
        return {
          name,
          genericName,
          category,
          manufacturer: "Reference listing",
          description: `${purpose}. Confirm strength, formulation and prescription requirements with a pharmacist.`,
          imageUrl: fileUrl,
          images: [{
            url: fileUrl,
            alt: `${name} medicine reference`,
            sortOrder: 0
          }],
          batchNumber: `MED-${String(index + 1).padStart(3, "0")}-2026`,
          purchasePrice: Math.round(sellingPrice * 0.75),
          sellingPrice,
          quantity: 100,
          minimumStock: 10,
          expiryDate: futureDate(24),
          supplier: supplier._id,
          location: `Medicine Rack ${String(index + 1).padStart(2, "0")}`,
          prescriptionRequired
        };
      }),
      ...[
        ["Cetaphil Healthy Renew Micellar Cleanser", "Micellar cleanser", "Cetaphil", "cetaphil-micellar-cleanser.webp", 1250, "Skincare"],
        ["Simple Refreshing Facial Wash", "Facial wash", "Simple", "simple-facial-wash.webp", 299, "Skincare"],
        ["Yuzu Daily Facial Cleanser", "Facial cleanser", "Yuzu", "yuzu-facial-cleanser.webp", 249, "Skincare"],
        ["Proactiv Revitalizing Toner", "Facial toner", "Proactiv", "proactiv-toner.webp", 899, "Skincare"],
        ["20% Vitamin C Serum", "Vitamin C serum", "Generic", "vitamin-c-serum.webp", 799, "Skincare"],
        ["Minimalist Multi-Peptides 10% Face Serum", "Peptide serum", "Minimalist", "minimalist-peptide-serum.webp", 699, "Skincare"],
        ["Hyaluronic Acid Serum", "Hyaluronic acid serum", "Generic", "hyaluronic-acid-serum.webp", 599, "Skincare"],
        ["CeraVe Moisturizing Cream", "Moisturizing cream", "CeraVe", "cerave-moisturizing-cream.webp", 1199, "Skincare"],
        ["Lakme Perfect Radiance Day Creme", "Day cream", "Lakme", "lakme-day-creme.webp", 450, "Skincare"],
        ["L'Oreal Paris Age Perfect Night Cream", "Night cream", "L'Oreal", "loreal-night-cream.webp", 899, "Skincare"],
        ["COSMO SPF 30 Sunscreen Cream", "Sunscreen SPF 30", "COSMO", "cosmo-spf-30-sunscreen.webp", 299, "Sun care"],
        ["Lotus Herbals Safe Sun SPF 50 Matte Gel", "Sunscreen SPF 50", "Lotus Herbals", "lotus-spf-50-mattegel.webp", 399, "Sun care"],
        ["Garnier SkinActive BB Cream", "BB cream", "Garnier", "garnier-bb-cream.webp", 399, "Makeup"],
        ["IT Cosmetics CC+ Cream SPF 50", "CC cream", "IT Cosmetics", "it-cosmetics-cc-cream.webp", 1999, "Makeup"],
        ["Revlon Illuminance Skin-Caring Foundation", "Foundation", "Revlon", "revlon-foundation.webp", 1299, "Makeup"],
        ["Radiant Concealer", "Concealer", "Generic", "radiant-concealer.webp", 599, "Makeup"],
        ["Faces Canada Weightless Stay Matte Compact", "Compact powder", "Faces Canada", "faces-canada-compact.webp", 550, "Makeup"],
        ["Kevyn Aucoin Smooth & Set Loose Powder", "Loose powder", "Kevyn Aucoin", "kevyn-aucoin-loose-powder.webp", 2800, "Makeup"],
        ["e.l.f. Hydrating Face Primer", "Face primer", "e.l.f.", "elf-hydrating-primer.webp", 449, "Makeup"],
        ["Everyday Makeup Essentials Set", "Makeup set", "Generic", "makeup-essentials-set.webp", 1499, "Makeup"],
        ["Revolution Super Bronzer", "Bronzer", "Revolution", "revolution-super-bronzer.webp", 699, "Makeup"],
        ["Eyeshadow Palette Set", "Eyeshadow palette", "Generic", "eyeshadow-palette-set.webp", 1799, "Makeup"],
        ["Maybelline Hypergloss Liquid Eyeliner", "Liquid eyeliner", "Maybelline", "liquid-eyeliner.webp", 499, "Makeup"],
        ["Lakme Eyeconic Kajal", "Kajal", "Lakme", "lakme-eyeconic-kajal.webp", 350, "Makeup"],
        ["Maybelline Sky High Mascara", "Mascara", "Maybelline", "maybelline-sky-high-mascara.webp", 799, "Makeup"],
        ["Eyebrow Pencil Duo", "Eyebrow pencil", "Generic", "eyebrow-pencil-duo.webp", 599, "Makeup"]
      ].map(([name, genericName, manufacturer, fileName, sellingPrice, cosmeticSubcategory], index) => ({
        name,
        genericName,
        category: "Cosmetics",
        categoryRef: cosmeticsCategory._id,
        manufacturer,
        description: `${cosmeticSubcategory} demo listing. Demo price: INR ${sellingPrice}. Confirm size, ingredients, shade, packaging, and availability with the seller.`,
        imageUrl: `/medicine-images/cosmetics/${fileName}`,
        images: [{
          url: `/medicine-images/cosmetics/${fileName}`,
          alt: `${name} cosmetic reference`,
          sortOrder: 0
        }],
        batchNumber: `COS-${String(index + 1).padStart(3, "0")}-2026`,
        purchasePrice: Math.round(sellingPrice * 0.8),
        sellingPrice,
        quantity: 30,
        minimumStock: 5,
        expiryDate: futureDate(36),
        supplier: supplier._id,
        location: "Cosmetics Shelf",
        prescriptionRequired: false
      }))
    ];

    if (medicineCount === 0) {
      await Medicine.insertMany(sampleMedicines);
      console.log("Sample medicines created");
    } else {
      let createdCount = 0;
      let updatedCount = 0;

      for (const item of sampleMedicines) {
        const existing = await Medicine.findOne({ batchNumber: item.batchNumber });
        if (!existing) {
          await Medicine.create(item);
          createdCount += 1;
          continue;
        }

        const updateFields = { ...item };
        delete updateFields.quantity;
        delete updateFields.supplier;
        await Medicine.updateOne(
          { _id: existing._id },
          { $set: { ...updateFields, isActive: true } }
        );
        updatedCount += 1;
      }

      console.log(`Created ${createdCount} and updated ${updatedCount} sample batches`);
    }

    const demoCustomerPassword = await bcrypt.hash("Customer123!", 12);
    const demoCustomers = [];
    for (const [index, name] of ["Aarav Shah", "Meera Patel", "Rohan Mehta"].entries()) {
      const customerEmail = `demo.customer${index + 1}@pharmameds.local`;
      const customer = await User.findOneAndUpdate(
        { email: customerEmail },
        {
          $setOnInsert: {
            name,
            email: customerEmail,
            password: demoCustomerPassword,
            role: "customer",
            emailVerified: true,
            isActive: true
          }
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      demoCustomers.push(customer);
    }

    const products = await Medicine.find({ isActive: true }).lean();
    let reviewCreatedCount = 0;
    for (const product of products) {
      const cosmeticsCategory = await Category.findById(product.categoryRef).lean().catch(() => null);
      const cosmetic = product.category === "Cosmetics" ||
        cosmeticsCategory?.slug === "cosmetics" ||
        cosmeticsCategory?.name?.toLowerCase().includes("cosmetic");

      const medicineTemplates = [
        [
          `Easy to find ${product.name}`,
          `${product.name} was clearly listed with the correct information and was available when I needed it. I confirmed the strength with the pharmacist before use.`
        ],
        [
          `Helpful details for ${product.name}`,
          `The product page for ${product.name} gave enough information to identify it and check availability. The ordering experience was smooth.`
        ],
        [
          `Reliable service for ${product.name}`,
          `I received ${product.name} with clear packaging and the batch details were easy to verify. I still followed the pharmacist's dosage advice.`
        ]
      ];
      const cosmeticTemplates = [
        [
          `${product.name} quality`,
          `${product.name} matched the reference listing and the packaging looked presentable. I checked the ingredients and shade before using it.`
        ],
        [
          `Good choice: ${product.name}`,
          `I found ${product.name} easy to identify and compare before purchase. The cosmetic product information was clear and helpful.`
        ],
        [
          `Pleasant experience with ${product.name}`,
          `${product.name} arrived in good condition and was suitable for my routine after a patch test. The listed description was useful.`
        ]
      ];
      const reviewTemplates = cosmetic ? cosmeticTemplates : medicineTemplates;

      for (const [index, customer] of demoCustomers.entries()) {
        const existingReview = await Review.findOne({
          medicine: product._id,
          user: customer._id
        });

        const rating = cosmetic ? [5, 4, 5][index] : [5, 4, 5][index];
        const reviewValues = {
          rating,
          title: reviewTemplates[index][0],
          comment: reviewTemplates[index][1],
          status: "approved",
          verifiedPurchase: true,
          moderationNote: "Approved demo review",
          moderatedBy: existingAdmin?._id || null,
          moderatedAt: new Date()
        };

        if (existingReview) {
          await Review.updateOne(
            { _id: existingReview._id },
            { $set: reviewValues }
          );
        } else {
          await Review.create({
            medicine: product._id,
            user: customer._id,
            ...reviewValues
          });
          reviewCreatedCount += 1;
        }
      }
    }

    console.log(`Created ${reviewCreatedCount} approved sample reviews`);
    console.log("Seed completed successfully");
  } catch (error) {
    console.error("Seed error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

seedData();