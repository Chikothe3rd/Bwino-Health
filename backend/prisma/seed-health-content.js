const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

async function main() {
  console.log('--- Seeding Multilingual Health Content (Direct PG) ---');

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

    // TUBERCULOSIS (TB)
    {
      title: 'Tuberculosis (TB) Awareness (English)',
      content: `TB is a bacterial infection that usually affects the lungs. 
      Prevention: 1. BCG vaccination at birth. 2. Good ventilation. 3. Cover mouth when coughing. 
      Symptoms: Cough for more than 2 weeks, night sweats, weight loss, and fever. 
      Treatment: TB is curable. Take the full course of medicines (6 months) as prescribed by the clinic.`,
    },
    {
      title: 'Ubulwele bwa TB no kucingilila (Bemba)',
      content: `TB lubwesho ulwasendama mu fipala.
      Ifyakucingilila: 1. Ukupoka icashila ca BCG ku fyana abafyalwa fye. 2. Mwalo wamwela uwalunga (ventilation). 3. Isaleni ku kanwa nga mulekufola.
      Ifishibilo: Ukukufola pa mishi ibili (2 weeks), ukupyata amenshi ubushiku, ukuonda (weight loss), no kupyu nenshi.
      Ukwishila: TB kuti yawama. Alyeni imiti yonse pa myeshi itandatu (6) iiyo balembele ku cipatala.`,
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

    // HIV/AIDS
    {
      title: 'HIV Prevention and ARV Treatment (English)',
      content: `HIV/AIDS is managed through life-long treatment. 
      Prevention: 1. Correct and consistent use of condoms. 2. PrEP. 3. VMMC (Circumcision). 4. Know your status! 
      Treatment: Antiretroviral therapy (ARV) keeps you healthy and prevents transmission. U=U (Undetectable = Untransmittable).`,
    },
    {
      title: 'Ukucingilila HIV no kusendo umuti wa ARV (Bemba)',
      content: `Ubulwele bwa HIV/AIDS bufwile ukusungwa mu muti uwingi ubushiku bonse.
      Ifyakucingilila: 1. Bomfyeni bakondomu imisango yonse. 2. PrEP. 3. Ukusembululwa (Circumcision). 4. Ishibeni ubusaka bwenu!
      Ukwishila: Imiti ya ARV ilasunga umubili wenu ubusaka kabili ilacingilila ukwambula kuli bambi. U=U.`,
    },

    // CHILD NUTRITION
    {
      title: 'Child Nutrition and Breastfeeding (English)',
      content: `Exclusive breastfeeding is recommended for the first 6 months. 
      Introduction of Foods: At 6 months, start solid foods (mash) while continuing breastfeeding up to 2 years. 
      Growth Monitoring: Take your child monthly to the Under-5 Clinic for weight monitoring.`,
    },
    {
        title: 'Ukusunga abana no kubonsha (Bemba)',
        content: `Onsheni fye umwana fye uluwele pa myeshi itandatu (6) iyakubalilapo.
        Ifyakulya ifyalundwako: Pa myeshi 6, tendekeni ukupeela umwana ifyakulya ifyakushina-shina (mash) uku ninshi muletwalilila no kumonsha mpaka mu myaka ibili (2).`,
    },
  ];

  try {
    await client.connect();
    
    await client.query('DELETE FROM "HealthContent"');
    console.log('Cleared existing HealthContent.');

    for (const data of healthData) {
      const embedding = Array(1536).fill(0);
      
      // Standard Postgres Array Format for REAL[] or vector[]: '{0,0,0...}' or CAST('...' as vector)
      // I'll try the array format first '{0,0,0...}'
      const embeddingArrayStr = `{${embedding.join(',')}}`;
      
      try {
        await client.query(
          'INSERT INTO "HealthContent" (id, title, content, embedding) VALUES (gen_random_uuid(), $1, $2, $3)',
          [data.title, data.content, embeddingArrayStr]
        );
        console.log(`Seeded: ${data.title}`);
      } catch (e) {
        // If it's a vector type, try the vector format '[0,0,0]'
        if (e.message.includes('vector')) {
           const vectorStr = `[${embedding.join(',')}]`;
           await client.query(
             'INSERT INTO "HealthContent" (id, title, content, embedding) VALUES (gen_random_uuid(), $1, $2, $3::vector)',
             [data.title, data.content, vectorStr]
           );
           console.log(`Seeded as vector: ${data.title}`);
        } else {
           throw e;
        }
      }
    }

    console.log('--- Seeding Completed Successfully ---');
  } catch (err) {
    console.error('Seeding FAILED:', err.message);
  } finally {
    await client.end();
  }
}

main();
