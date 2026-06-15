# Apartment Viewer: Spatial & High-Dimensional Search Engine

Welcome to the course project for **Management of Complex Data Types (SoSe 2026)**. In this project, you will build the core algorithmic components of a spatial, semantic and time series search engine for apartment listings in Berlin.

## Project Overview

You are provided with a full-stack web application (frontend and backend) designed to visualize and filter synthetically generated apartment offers. Each apartment listing features structured metadata, semantic descriptions, and complex spatial geometries.

The spatial objects fall into three categories:

1. **Points**: Concrete addresses, represented by a point at the center of the associated building.
2. **(Multi)LineStrings**: Street-level addresses where the exact house number is unknown.
3. **(Multi)Polygons**: District-level approximations when only the postal code (PLZ) is provided.

Additionally, the dataset includes complex isochrone polygons that describe areas reachable within a 2-minute walk from various train stations in Berlin. Because of the complexity of these shapes, a concave hull approximation has been applied to decrease vertex count and improve rendering performance.

Through a lightweight vanilla JavaScript frontend and a Python based backend, the system allows users to view, filter, and query these apartments. In the base state, naive brute-force algorithms execute these queries, which scales poorly. Over the course of four main exercises, you will systematically replace these naive implementations with efficient, scalable index structures. moving from traditional spatial indices, over advanced high-dimensional vector search, to time series index structures.

## Initial Setup

This project was tested to work with `uv` and `Python 3.13`. However, you can use any package manager or virtual environment as long as you install all dependencies stated in `pyproject.toml`.

For ease of use, we strongly recommend `uv`. If you have not done so, first set up `uv` as described in the [official documentation](https://docs.astral.sh/uv/getting-started/installation/).

Create a virtual environment and synchronize the dependencies:

```bash
uv venv
uv sync
```

Unzip the provided `data.zip` into a directory called `data/`.

```bash
unzip data.zip
```

You can now run the application with:

```bash
uv run python -m backend.app.main
```

The backend starts at [`http://127.0.0.1:5001`](http://127.0.0.1:5001). Visit the home page and click on _View Map_ to look at the apartments, or directly navigate to [`http://127.0.0.1:5001/map`](http://127.0.0.1:5001/map).

### Running the Tests

To verify your implementations, a suite of unit tests is provided in the `tests/` directory.

You can run all tests at once using the built-in `unittest` module:

```bash
uv run python -m unittest discover tests
```

Alternatively, you can run the tests for a specific exercise by executing its corresponding test file. For example, to run the tests for Exercise 1:

```bash
uv run python tests/test_ex1_rtree.py
```

---

## Exercise 1: Efficient Apartment Access

The functionality of filtering apartments by selecting train stations is rather slow without specialized indices. Currently, activating the spatial index switch in the frontend has no effect. Your first task is to implement a working R-Tree to optimize spatial intersections.

A skeletal class for your R-Tree implementation is provided in `backend/indices/spatial/rtree.py`. Your implementation should follow the structural principles described in [the original R-Tree paper by Guttman (1984)](https://doi.org/10.1145/971697.602266). Additionally, for efficient initial construction of the R-Tree, implement the Sort-Tile-Recursive (STR) bulk loading algorithm as described in your [reading material](https://moodle.hpi.de/mod/resource/view.php?id=38322).

### Required Methods

- `RTree.insert(self, point: IndexableSpatialObject)`: Insert a geometry into the tree.
- `RTree.delete(self, point: IndexableSpatialObject)`: Delete a geometry from the tree.
- `RTree.bulk_load(self, points: List[IndexableSpatialObject])`: Use the STR algorithm to construct a well-formed R-Tree from a batch of objects.

For a streamlined implementation, strongly adhere to the pre-defined method signatures for internal tree adjustments:

- `RTree._choose_leaf` - Select appropriate leaf node for insertion
- `RTree._split_node` - Split an overflowing node
- `RTree._adjust_tree` - Update nodes to fulfill requirements and update MBRs
- `RTree._find_leaf` - Locate the leaf containing a geometry
- `RTree._condense_tree` - Handle underflowing nodes after deletion

**Technical Specifications:**

- **Minimum Fill Rate:** Ensure nodes maintain a minimum fill rate of `node_capacity // 2`, as is standard for R-Trees.
- **Geometries:** Inspect `backend/data/ndShapes.py` for geometric models. The `IndexableSpatialObject` base class is crucial. The most important method is `IndexableSpatialObject.intersects()`, and each object exposes its Minimum Bounding Rectangle via the `IndexableSpatialObject.mbr` property.
- **Heuristics:** Utilize `MBR.enlarged_area_with()` to compute insertion penalties when traversing the tree.

_Note: Only modify `backend/indices/spatial/rtree.py`. Correctness will be verified via `uv run python tests/test_ex1_rtree.py` and checking your code by hand._

**Submission:** Upload `backend/indices/spatial/rtree.py` to Moodle.

---

## Exercise 2: Efficient Spatial Join

With a functional R-Tree from Exercise 1, you will now utilize it to perform advanced multi-tree operations. The goal is to efficiently generate intersection statistics between `Streets` (LineStrings) and `Concrete Addresses` (Points).

A new switch is available in the frontend that draws street lines with a thickness corresponding to the number of individual apartments located on that street.

Your task is to implement the **synchronized tree traversal algorithm** (also known as tree-matching) to perform an efficient spatial join across two independently constructed R-Trees. Use the intersects predicate as the join condition.

You can run the tests of the join only with:

```bash
uv run python -m unittest tests.test_ex2_join_nn.TestExercise2Join
```

### Required Implementation

- `indexed_spatial_join_synchronized_tree_traversal` located in `backend/filter/spatial/join.py`.

### Additional Implementation

for the next exercise, the R-Trees will need to be extended with a nearest neighbor search operator. This exercise should not take too long to implement. It is advised to use spare time to start implementing the nearest neighbor search.

Use **single pass algorithm** to find the nearest neighbor. You do **not** need to implement a **k**-Nearest Neighbor search. It is enough to implement k=1 and to implement the distance between **MBR** of objects stored in the index a N-Dimensional **point**. 

The MBR also implements min and max distance to an `NDPoint` now.

**Submission:** Upload `backend/filter/spatial/join.py` to Moodle.
