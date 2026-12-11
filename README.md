# Disability by Age and Place

An academic project by Daniel Cope for Assignment Two, *Presenting Datasets Using Immersive Technologies*, at Canterbury Christ Church University (CCCU).

The project uses Census 2021 data to explore how reported disability varies by age and place. It presents the data through four interactive visualisations with marker-based augmented reality (AR) views. The visualisations let you compare disability categories by age group, explore geographic patterns and inspect the connections between age groups and disability categories.

[Open the project on GitHub Pages](https://freemandanielcope.github.io/CCCU-NHS-Disability-by-Age-and-Place/)

## Visualisations

| Visualisation | What it shows | Repository files |
| --- | --- | --- |
| 3D Categorical Bubble Plot | Compares disability categories across eight age groups and 42 English integrated care boards (ICBs). Larger bubbles represent higher percentages within an ICB and age group. | [Plot, AR viewer and assets](visualisations/3d-categorical-bubble-plot/) |
| Extruded 3D Choropleth Map | Shows the share of residents reporting limited day-to-day activities across England and Wales. Taller areas and warmer colours indicate higher percentages. | [Interactive map](Disability_by_Age_and_Place.html) · [AR viewer and assets](visualisations/extruded-3d-choropleth-map/) |
| Weighted Bipartite Graph | Links age groups to disability categories within a selected English ICB. The interactive graph also provides a table of counts and percentages. | [Graph, AR viewer and assets](visualisations/weighted-bipartite-graph/) |
| 3D proportional-symbol map | Displays eight colour-coded age bands, three general health groups and four disability categories for 53 areas in a single 3D scene. Disability categories use shades of each age colour. Includes marker-based AR, an exact-value table and a CSV export of all 5,088 observations. | [Map, AR and data](visualisations/3d-proportional-symbol-map/) |

## Counter-example: Figure 13 in 3D

Figure 13 in the report is a 2D rank slope chart of the 42 ICBs, linking each board's rank at all ages to its rank at 75 and over. On 11 December 2026 the chart image was converted into a 3D model with Meshy's image-to-3D generator (Meshy 7.5). The [screen recording (57 seconds)](visualisations/figure-13-icb-connectivity-3d/demo.mp4) shows that depth adds occlusion, the board names become unreadable relief and the 2,088,464-face mesh holds none of the ranks as data. It is kept as an example of a poor dataset for 3D visualisation. See also the [screenshots](visualisations/figure-13-icb-connectivity-3d/screenshots.jpg) and the [original 2D chart](visualisations/figure-13-icb-connectivity-3d/figure-13-rank-slope-2d.png).

## Using the AR views

On the [project homepage](https://freemandanielcope.github.io/CCCU-NHS-Disability-by-Age-and-Place/), choose **View marker** and display the marker on another screen or print it. On your phone, choose **Open in AR**, allow camera access and point the camera at the marker. All four visualisations include demo videos, including the [3D proportional-symbol map AR demo (24 seconds)](https://freemandanielcope.github.io/CCCU-NHS-Disability-by-Age-and-Place/visualisations/3d-proportional-symbol-map/demo.mp4). The 3D proportional-symbol map also has a [downloadable GLB](visualisations/3d-proportional-symbol-map/3D_Proportional_Symbol_Map.glb) and a [standalone AR viewer for the GLB](https://freemandanielcope.github.io/CCCU-NHS-Disability-by-Age-and-Place/visualisations/3d-proportional-symbol-map/ar/). The standalone viewer uses the [bubble plot marker](visualisations/3d-categorical-bubble-plot/marker.png).

## Data source

Office for National Statistics (2023), [*Disability by general health by age*](https://www.ons.gov.uk/datasets/RM069/editions/2021/versions/1), Census 2021, dataset RM069, version 1.

[Download the screened and filtered ONS workbook](data/ONS_Census_2021_ICB_Age_Disability_Screened.xlsx) for the age and disability extract. It contains 1,720 observations across eight age bands and five disability categories for 42 English integrated care boards and Wales. The Excel file includes the dataset and ONS metadata sheets.

The [3D map's data snapshot](visualisations/3d-proportional-symbol-map/rm069.json) uses the ONS published observations for [countries](https://api.beta.ons.gov.uk/v1/datasets/RM069/editions/2021/versions/1/json?area-type=ctry), [English regions](https://api.beta.ons.gov.uk/v1/datasets/RM069/editions/2021/versions/1/json?area-type=rgn) and [ICBs](https://api.beta.ons.gov.uk/v1/datasets/RM069/editions/2021/versions/1/json?area-type=icb). Its [data preparation script](visualisations/3d-proportional-symbol-map/prepare_data.py) accepts those three responses in that order. It stores one national Wales series and leaves out the duplicate Wales entries in the other downloads. The map reuses the generalised ICB and country boundaries from the choropleth, with approximate inset positions for regional and country columns.

The new map uses [A-Frame](https://aframe.io/) and [AR.js 3.4.7](https://github.com/AR-js-org/AR.js/tree/3.4.7). Its bundled camera calibration file is the [default AR.js calibration](https://github.com/AR-js-org/AR.js/blob/3.4.7/data/data/camera_para.dat).

The visualisations are for academic purposes only.
