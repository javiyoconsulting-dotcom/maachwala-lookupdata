# lookupdata

Node.js microservice for lookup data from PostgreSQL.

## Endpoints

```http
GET /lookup/businesstype
```

```http
GET /lookup/businessregion
```

```http
GET /lookup/getproducts
```

Response:

```json
[
  {
    "number": 1,
    "description": "Example"
  }
]
```

## Setup

```powershell
cd lookupdata
npm install
Copy-Item .env.example .env
```

Update `.env` with the database password:

```env
PGPASSWORD=your-supabase-password
```

Run the service:

```powershell
npm start
```

The service listens on `http://localhost:3000` by default.

## Google Cloud Run

This service is ready for Cloud Run. Do not upload `.env`; pass settings as Cloud Run environment variables or Secret Manager values.

Required environment variables:

```env
PGHOST=aws-1-ap-south-1.pooler.supabase.com
PGPORT=6543
PGDATABASE=postgres
PGUSER=postgres.ofqhwumptcehlzialsjg
PGPASSWORD=your-supabase-password
PGSSLMODE=require
LOOKUP_CACHE_TTL_SECONDS=3600
```

Cloud Run will provide `PORT` automatically.

Deploy without using local `gcloud`:

1. Open Google Cloud Console.
2. Go to Cloud Run.
3. Select Create service.
4. Choose Continuously deploy from source repository or deploy a container image built from this `Dockerfile`.
5. Set service name to `lookupdata`.
6. Set container port to `8080`.
7. Add the environment variables above.
8. Deploy.

If using Cloud Shell instead of local `gcloud`, run the deploy from the `lookupdata` folder after uploading or cloning the project:

```bash
gcloud run deploy lookupdata \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars PGHOST=aws-1-ap-south-1.pooler.supabase.com,PGPORT=6543,PGDATABASE=postgres,PGUSER=postgres.ofqhwumptcehlzialsjg,PGSSLMODE=require,LOOKUP_CACHE_TTL_SECONDS=3600 \
  --set-secrets PGPASSWORD=lookupdata-db-password:latest
```

To build a Docker image in Google Cloud and deploy it with Cloud Build:

```bash
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com

gcloud artifacts repositories create lookupdata \
  --repository-format=docker \
  --location=asia-south1

printf 'your-supabase-password' | gcloud secrets create lookupdata-db-password --data-file=-

git clone https://github.com/javiyoconsulting-dotcom/maachwala-lookupdata.git
cd maachwala-lookupdata
gcloud builds submit --region=asia-south1 --config=cloudbuild.yaml
```

## Caching

Lookup responses are cached in memory for `LOOKUP_CACHE_TTL_SECONDS`.
The default is `3600` seconds.

Force a refresh from the database:

```http
GET /lookup/businesstype?refresh=true
GET /lookup/businessregion?refresh=true
GET /lookup/getproducts?refresh=true
```

## Database Query

The endpoints read:

```sql
SELECT "number", "description"
FROM core.businesstype
ORDER BY "number";

SELECT type AS "number", region AS "description"
FROM core.businessregion
ORDER BY type;

SELECT productid, name, size
FROM core.fishmaster
WHERE active = true
ORDER BY productid;
```
