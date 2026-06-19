# API Keys & Secrets

## ExchangeRate-API
- Key: [shared within team privately]
- Store in a .env file as: EXCHANGE_RATE_API_KEY=5a...
- .env is in .gitignore

### Rotation
1. Log in to the ExchangeRate-API dashboard.
2. Generate a new API key.
3. Update EXCHANGE_RATE_API_KEY in .env on the server with the new key.
4. Restart the backend service so the new key takes effect.
5. Delete the old key from the dashboard once the new one is confirmed working.
6. Reshare the key within members of the tem

Rotate immediately if the key is ever exposed.

## REST Countries
No key required. 

## Nominatim (OpenStreetMap)
No key required. User-Agent header must be set in all requests:
User-Agent: SciberDragons/1.0 (your_sfsu_email@sfsu.edu)
No rotation needed — if the User-Agent ever needs to change (e.g. contact email changes), just update it in the codebase.