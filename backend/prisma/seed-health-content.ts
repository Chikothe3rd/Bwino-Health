import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// @ts-ignore
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('--- Seeding Multilingual Health Content ---');

  // Dynamically import transformers since it's ESM
  const { pipeline } = await import('@huggingface/transformers');
  console.log('Loading embedding model...');
  const extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    dtype: 'q8',
  });

  const healthData = [
    // MALARIA
    {
      title: 'Malaria Prevention and Treatment (English)',
      content: `Malaria is caused by parasites transmitted through the bites of infected female Anopheles mosquitoes. 
      Prevention: 1. Sleep under insecticide-treated nets. 2. Use mosquito repellents. 3. Clear stagnant water around your home. 
      Symptoms: Fever, headache, chills, and vomiting. 
      Treatment: Seek medical attention immediately if you have symptoms. Use ACTs (Artemisinin-based Combination Therapy) as prescribed by a doctor.`,
    },
    {
      title: 'Ukucingilila no Kushila ubulwele bwa Malaria (Bemba)',
      content: `Ubulwele bwa Malaria bwisila mu kulaswa kwa kanyelele aka kashikulu aka Anopheles akakwete ubulwele.
      Ifyakucingilila: 1. Sendameni mwi koka (mosquito net) ilisashilwe umuti. 2. Bomfyeni umuti uutamfya utunyelele. 3. Fisheni amenshi ayasandama mupepi na mayanda yenu.
      Ifishibilo: Ukupyu nenshi (fever), umutwe, ukukanka, no kuluka.
      Ukwishila: Muyeni ku cipatala mu kwangufyanya nga mwanfwa ifishibilo. Bomfyeni imiti ya ACTs iiyo badokota bamwingishila.`,
    },
    {
      title: 'Pabalelo ni Pulafo ya Malaria (Lozi)',
      content: `Butuku bwa Malaria buiswa ki mungi wa lingongoli za mufuta wa Anopheles ze kwasize butuku bo.
      Pabalelo: 1. Mu lobale ka mwa likoka ze kwasizwe mulyani. 2. Mu itusise mulyani o leleka mangongoli. 3. Mu lundule mezi a mwa likuba mwa mabasi a mina.
      Litaluso: Mufutumala, butuku bwa tohó, ku kangeza, ni kuaza.
      Pulafo: Mu ye kwa sipatela hona cwale ha mu ikutwa litaluso ze. Mu itusise mulyani wa ACTs o filwe ki mualafi.`,
    },
    {
      title: 'Kuvumbulula Alimwi a Kusilika Malaliya (Tonga)',
      content: `Bulwazi bwa Malaliya bupandulwa amanjelele abakayaintu a Anopheles aakwete bulwazi.
      Kuvumbulula: 1. Amone kuti muloona mukati kamakoka aakabikwa mulyani. 2. Amubelesye mulyani utanda manjelele. 3. Amupange busaka amenshi aayungulukide mumaanda aanu.
      Zitondezyo: Kupyu nenshi, mutwe, kukanka, alimwi a kuluka.
      Kusilika: Amuye kucipatala lino-lino mwaabona zitondezyo eezi. Amubelesye misamu ya ACTs iyakapandulwa adokota.`,
    },

    // MATERNAL HEALTH
    {
      title: 'Maternal Health and Ante-Natal Care (English)',
      content: `Pregnant women should attend at least 8 antenatal care (ANC) visits. 
      Nutrition: Eat a balanced diet rich in iron, folic acid, and calcium. 
      Danger Signs: Severe headache, blurred vision, swelling of hands/face, or heavy bleeding. 
      Labor: Have a birth plan and deliver at a health facility with a skilled birth attendant.`,
    },
    {
      title: 'Ubusaka bwa kwa Mayo Uwimita (Bemba)',
      content: `Banatumbu bafwile ukuya ku cipatala imiku cinekonsekonse (8) mu kupimwa ubusaka.
      Ifyakulya: Alyeni ifyakulya ifyalekanalekana ifikwete ifyakubikamo umubili (iron, folic acid, calcium).
      Ifishibilo Ifyabipa: Umutwe uukalamba, ukufimba amenshi, ukufimba amaboko nangu icinso, nangu ukufuma umulopa uwingi.
      Ukupaapa: Mukwate amano pali fyo mukapaapa, kabili payeni ku cipatala fye apo badokota balipo.`,
    },
    {
      title: 'Pabalelo ya baima ni bualafi bwa baima (Lozi)',
      content: `Basali ba baima ba lukela ku ya kwa sipatela ha 8 kuli bayo itatubiswa.
      Lico: Mu ce lico ze fapana-fapana ze na ni mulyani wa iron, folic acid, ni calcium.
      Litaluso ze lubeta: Butuku bwa tohó bo bu maswe, ku sa bona hande, ku ruluha kwa mazoho kamba sifateho, kamba ku zwa madi amañata.
      Ku pepa: Mu be ni mulelo wa ku pepela mwa sipatela mwa ku fumaneha baalafi ba ba zibi hande mosebezi.`,
    },
    {
      title: 'Bwakulile bwa baana-maizibo a bamatumbu (Tonga)',
      content: `Banatumbu beelede kuunka kucipatala ziindi zili lusele (8) kuti bakapimwe ubusaka.
      Zyakulya: Amulye zyakulya zili kabotu kuli iron, folic acid, alimwi a calcium.
      Zitondezyo zibi: Mutwe uucisa kapati, kutabona kabotu, kufwimba kumatwi nanka kuminu, alimwi a kuzwa madi manji.
      Kutumbuka: Amubike amano kukulandula kutumbuka kucipatala kuli badokota bakomenene.`,
    },

    // CHOLERA
    {
      title: 'Cholera Prevention and Hygiene (English)',
      content: `Cholera is an acute diarrheal infection caused by ingestion of contaminated food or water. 
      Prevention: 1. Drink boiled or chlorinated water. 2. Wash hands with soap after using the toilet and before eating. 3. Thirsty? Use ORS (Oral Rehydration Salts). 
      Symptoms: Watery diarrhea (rice-water stools) and vomiting. 
      Emergency: Cholera can kill within hours if not treated. Go to a CTC (Cholera Treatment Centre) immediately.`,
    },
    {
      title: 'Ukucingilila ubulwele bwa Kolera (Bemba)',
      content: `Ubulwele bwa Kolera bufumina mu kulya ifyakulya nangu ukunwa amenshi ayakwete ubusaka ububipa.
      Ifyakucingilila: 1. Nweni amenshi ayapike nangu ayabikwa umuti wa chlorine. 2. Sambeni amaboko ne sopyo nga mwatula ku cimbusu nangu mu kutila mulye. 3. Nga mwaba ne cilaka, bomfyeni umuti wa ORS.
      Ifishibilo: Ukupululuka amenshi fye (diarrhea) no kuluka.
      Macitacita: Kolera kuti yaipaya muli ma awala fye ayanono. Muyeni ku cipatala ca Kolera (CTC) mu kwangufyanya.`,
    },
    {
      title: 'Pabalelo ya butuku bwa Kolera (Lozi)',
      content: `Butuku bwa Kolera buzwa kwa lico kamba mezi a masila a na ni twatushi tu maswe.
      Pabalelo: 1. Mu nwe mezi a bileisizwe kamba a na ni chlorine. 2. Mu tapise mazoho ka sisepe ha mu zwa kwa simbuzi kamba pili mu si ka ca kale. 3. Ha mu shwa linyolwa, mu itusise mulyani wa ORS.
      Litaluso: Ku pululuka madi-madi ni kuaza.
      Potlako: Kolera ya bulaya mwa lihora ze nyinyani. Mu ye kwa sipatela sa Kolera (CTC) ka bubebe.`,
    },
    {
      title: 'Kuvumbulula Alimwi a Kusilika Kolera (Tonga)',
      content: `Bulwazi bwa Kolera bupandulwa amenshi aakwete bulwazi nanka zyakulya zisofwaide.
      Kuvumbulula: 1. Amone kuti mwanwa amenshi aayungulukide nanka aabikwa mulyani wa chlorine. 2. Amusage maanza asisibi mwaazwa kucimbusu nanka mwaataye kulya. 3. Mwaaba ni cilaka, amubelesye misamu ya ORS.
      Zitondezyo: Kupululuka amenshi fye alimwi a kuluka.
      Mapenzi: Kolera ilajaya muma awala fye aniini. Amuye kucipatala cibukaufi (CTC) lino-lino.`,
    },

    // NUTRITION
    {
      title: 'Child Nutrition and Breastfeeding (English)',
      content: `Exclusive breastfeeding is recommended for the first 6 months. 
      Introduction of Foods: At 6 months, start solid foods (mash) while continuing breastfeeding up to 2 years. 
      Vitamin A: Ensure children receive Vitamin A supplementation at health posts. 
      Growth Monitoring: Take your child for monthly weight and height checkups (Under-5 Clinic).`,
    },
    {
      title: 'Ukusunga abana no kubonsha (Bemba)',
      content: `Onsheni fye umwana fye uluwele pa myeshi itandatu (6) iyakubalilapo.
      Ifyakulya ifyalundwako: Pa myeshi 6, tendekeni ukupeela umwana ifyakulya ifyakushina-shina (mash) uku ninshi muletwalilila no kumonsha mpaka mu myaka ibili (2).
      Vitamin A: Shininkisheni ukuti abana bapoka Vitamin A ku fipala.
      Ukupima Ukukula: Twaleni umwana ku kupimwa umuchinshi no kulepa cila mweshi (Under-5 Clinic).`,
    },
    {
      title: 'Pabalelo ya lico za banana (Lozi)',
      content: `Mu anyise feela mwana mabele ka likweli ze 6 za makalelo.
      Lico ze lunduzwi: Ha mwana a na ni likweli ze 6, mu kale ku mu fumanisa lico ze bunolo (mash) huku mu sweli ku mu anyisa ku fitela a ba ni lilimo ze peli (2).
      Vitamin A: Mu bone kuli banana ba fumana Vitamin A kwa sipatela.
      Ku pima ku hula: Mu tise mwana kwa ku pimiwa situlo ni butelele cila kweli (Under-5 Clinic).`,
    },
    {
      title: 'Kuyubula mwana alimwi a kuminya (Tonga)',
      content: `Amuminye mwana amabele feela mumiyezi iili mutandatu (6) iyakutaanguna.
      Zyakulya ziyungizidwe: Kumiyezi iili mutandatu, amutalike kupa mwana zyakulya zili kabotu huku amuzumanana kuminya kusikila kumyaka iili yobile (2).
      Vitamin A: Amubone kuti baana batambula Vitamin A kucipatala.
      Kupima kukula: Amutole mwana mukapimwe kulepa amuchinshi cila mwezi (Under-5 Clinic).`,
    },
  ];

  // Clear existing to avoid duplicates if re-running
  await prisma.healthContent.deleteMany({});

  for (const data of healthData) {
    try {
      const output = await extractor(data.title + "\n" + data.content, { pooling: 'mean', normalize: true });
      const embeddingArray = Array.from(output.data as Float32Array);
      
      await prisma.healthContent.create({
        data: {
          title: data.title,
          content: data.content,
          embedding: embeddingArray,
        },
      });
      console.log(`Seeded with embedding: ${data.title}`);
    } catch (err: any) {
      console.error(`Failed to seed ${data.title}:`, err.message);
    }
  }

  console.log('--- Seeding Completed Successfully ---');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
