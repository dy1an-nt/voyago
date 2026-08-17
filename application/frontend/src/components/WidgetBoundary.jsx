import { Component } from "react";

// The itinerary page composes several independent panels fed by external
// providers (flights, hotels, advisories, exchange rates). Each already handles
// its own failed request, but an unexpected shape from one of them must not
// throw past the panel and unmount the whole page — the traveler still needs
// the itinerary they came to read. Error boundaries have no hook equivalent,
// which is the one reason this file is a class.
export default class WidgetBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { failed: false };
    }

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        if (this.state.failed) {
            return (
                <div className="rounded-md border border-white/20 bg-panel p-5 text-sm text-white/70">
                    {this.props.label} could not be displayed.
                </div>
            );
        }
        return this.props.children;
    }
}
