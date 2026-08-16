class AirportAvailabilityModel {
    constructor() {
        this.trainingData = [];
        this.isReady = false;
        this.readyPromise = this.loadDataset();
    }

    async loadDataset() {
        try {
            const response = await fetch('/static/data/airportDataset.json');
            if (!response.ok) {
                throw new Error('Unable to load airport dataset');
            }
            const samples = await response.json();
            this.train(samples);
            this.isReady = true;
        } catch (error) {
            console.error('Airport model dataset load failed:', error);
            this.isReady = false;
        }
    }

    train(samples) {
        this.trainingData = samples.map(sample => ({
            destination: sample.destination.trim().toLowerCase(),
            hasAirport: Boolean(sample.hasAirport),
        }));
    }

    predict(destination) {
        const normalized = String(destination || '').trim().toLowerCase();
        if (!normalized) {
            return { hasAirport: true, reason: 'no destination' };
        }

        if (!this.isReady) {
            return { hasAirport: true, reason: 'model not ready' };
        }

        const matched = this.trainingData.find(sample => normalized.includes(sample.destination));
        if (matched) {
            return { hasAirport: matched.hasAirport, reason: `matched ${matched.destination}` };
        }

        return { hasAirport: true, reason: 'default airport available' };
    }
}

const airportModel = new AirportAvailabilityModel();
window.airportModel = airportModel;
window.AirportAvailabilityModel = AirportAvailabilityModel;
