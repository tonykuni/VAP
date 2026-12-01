declare module "plotly.js-basic-dist-min" {
  interface PlotlyApi {
    react: (el: HTMLElement, data: object[], layout: object, config?: object) => Promise<unknown>;
    purge: (el: HTMLElement) => void;
    Plots: { resize: (el: HTMLElement) => void };
  }
  const Plotly: PlotlyApi;
  export default Plotly;
}
